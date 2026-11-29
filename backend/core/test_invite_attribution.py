from datetime import timedelta
import uuid

from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from core.models import (
    AccountAcquisition,
    AnalyticsIdentity,
    Match,
    Movie,
    RoomAnalyticsRef,
    Session,
    SessionInvitation,
    SessionJoinAttribution,
    Swipe,
    WatchlistItem,
)
from core.services.attribution import compute_k_factor_metrics


class PrivacySafeInviteAttributionTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def _create_user_with_token(self, username, password=None, days_old=0):
        if password:
            user = User.objects.create_user(
                username=username,
                email=username if "@" in username else f"{username}@example.com",
                password=password,
            )
        else:
            user = User.objects.create(username=username)
            user.set_unusable_password()
            user.save()
        if days_old > 0:
            User.objects.filter(pk=user.pk).update(
                date_joined=timezone.now() - timedelta(days=days_old)
            )
            user.refresh_from_db()
        token = Token.objects.create(user=user)
        return user, token

    def test_opaque_analytics_ids_are_random_and_distinct_from_db_ids(self):
        res = self.client.post("/api/auth/guest-provision/", {}, format="json")
        self.assertEqual(res.status_code, 201)
        user_payload = res.data["user"]
        analytics_id = user_payload["analytics_id"]
        # Valid UUID, not integer DB ID, not guest_uuid
        parsed = uuid.UUID(analytics_id)
        self.assertNotEqual(str(parsed), str(user_payload["id"]))
        self.assertNotEqual(str(parsed), str(user_payload["guest_uuid"]))

        # Session create exposes opaque room_ref distinct from code and numeric id
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {res.data['token']}")
        room_res = self.client.post("/api/sessions/create/", {}, format="json")
        self.assertEqual(room_res.status_code, 201)
        room_ref = room_res.data["room_ref"]
        uuid.UUID(room_ref)
        self.assertNotEqual(room_ref, str(room_res.data["id"]))
        self.assertNotEqual(room_ref, room_res.data["code"])

    def test_first_touch_acquisition_preserved_and_emails_scrubbed(self):
        user, token = self._create_user_with_token("creator_acq@example.com", "StrongPass123!")
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        first = self.client.post(
            "/api/analytics/acquisition/",
            {
                "source": "reddit",
                "medium": "social",
                "campaign": "launch_week",
                "referrer_domain": "reddit.com",
                "landing_path": "/join/SECRET99?email=user@example.com",
            },
            format="json",
        )
        self.assertEqual(first.status_code, 200)
        self.assertTrue(first.data["recorded"])

        # Subsequent call must NOT overwrite first touch
        second = self.client.post(
            "/api/analytics/acquisition/",
            {
                "source": "instagram",
                "medium": "reels",
                "campaign": "second_touch",
            },
            format="json",
        )
        self.assertEqual(second.status_code, 200)
        self.assertFalse(second.data["recorded"])
        self.assertEqual(second.data["source"], "reddit")

        acq = AccountAcquisition.objects.get(user=user)
        self.assertEqual(acq.source, "reddit")
        self.assertEqual(acq.landing_path, "/join/:code")
        self.assertNotIn("SECRET99", acq.landing_path)
        self.assertNotIn("@", acq.landing_path)

    def test_multiple_invitations_per_room_and_guest_provisioning_new_user_flow(self):
        # Creator provisions guest and creates room
        host_prov = self.client.post("/api/auth/guest-provision/", {}, format="json")
        host_token = host_prov.data["token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {host_token}")
        self.client.post(
            "/api/analytics/acquisition/",
            {"source": "reels", "medium": "video", "campaign": "couple_hook"},
            format="json",
        )
        room = self.client.post("/api/sessions/create/", {}, format="json").data

        # Host sends two invitations for the SAME room via different channels
        inv1_res = self.client.post(
            f"/api/sessions/{room['id']}/invitations/",
            {"channel": "whatsapp", "invite_id": "inv_wa_111111"},
            format="json",
        )
        self.assertEqual(inv1_res.status_code, 201)

        inv2_res = self.client.post(
            f"/api/sessions/{room['id']}/invitations/",
            {"channel": "copy_link", "invite_id": "inv_cp_222222"},
            format="json",
        )
        self.assertEqual(inv2_res.status_code, 201)

        # Friend opens ONLY inv2 unauthenticated -> returns opaque metadata only
        anon = APIClient()
        open_res = anon.post("/api/analytics/invites/inv_cp_222222/open/", {}, format="json")
        self.assertEqual(open_res.status_code, 200)
        self.assertTrue(open_res.data["valid"])
        self.assertEqual(open_res.data["channel"], "copy_link")
        self.assertNotIn("code", open_res.data)
        self.assertNotIn("creator", open_res.data)

        # Friend gets freshly guest-provisioned and joins via inv2
        friend_prov = anon.post("/api/auth/guest-provision/", {}, format="json")
        friend_token = friend_prov.data["token"]
        anon.credentials(HTTP_AUTHORIZATION=f"Token {friend_token}")
        join_res = anon.post(
            "/api/sessions/join/",
            {
                "code": room["code"],
                "invite_id": "inv_cp_222222",
                "join_method": "invite_link",
                "channel": "copy_link",
            },
            format="json",
        )
        self.assertEqual(join_res.status_code, 200)
        self.assertFalse(join_res.data["already_joined"])
        attr = join_res.data["analytics_attribution"]
        self.assertEqual(attr["invite_id"], "inv_cp_222222")
        self.assertEqual(attr["channel"], "copy_link")
        self.assertEqual(attr["join_method"], "invite_link")
        self.assertTrue(attr["is_new_user"])

        inv1 = SessionInvitation.objects.get(invite_id="inv_wa_111111")
        inv2 = SessionInvitation.objects.get(invite_id="inv_cp_222222")
        self.assertIsNone(inv1.joined_at)
        self.assertIsNotNone(inv2.joined_at)
        self.assertEqual(inv2.opened_count, 1)
        self.assertEqual(inv2.creator_acq_source, "reels")
        self.assertTrue(inv2.joined_is_new_user)

        # Idempotent retry does NOT count as a second join
        retry = anon.post(
            "/api/sessions/join/",
            {"code": room["code"], "invite_id": "inv_wa_111111", "join_method": "invite_link"},
            format="json",
        )
        self.assertEqual(retry.status_code, 200)
        self.assertTrue(retry.data["already_joined"])
        inv1.refresh_from_db()
        self.assertIsNone(inv1.joined_at)

    def test_returning_user_vs_new_user_and_manual_code_join(self):
        host, host_token = self._create_user_with_token("host_ret@example.com", "StrongPass123!")
        returning_user, returning_token = self._create_user_with_token(
            "returning_friend@example.com", "StrongPass123!", days_old=10
        )
        movie = Movie.objects.create(tmdb_id=99001, title="Test Film")
        WatchlistItem.objects.create(user=returning_user, movie=movie)

        self.client.credentials(HTTP_AUTHORIZATION=f"Token {host_token.key}")
        room = self.client.post("/api/sessions/create/", {}, format="json").data
        self.client.post(
            f"/api/sessions/{room['id']}/invitations/",
            {"channel": "whatsapp", "invite_id": "inv_ret_33333"},
            format="json",
        )

        # Returning user enters room manually via code (does NOT mark whatsapp invite as joined)
        ret_client = APIClient()
        ret_client.credentials(HTTP_AUTHORIZATION=f"Token {returning_token.key}")
        join_res = ret_client.post(
            "/api/sessions/join/",
            {"code": room["code"], "join_method": "manual_code"},
            format="json",
        )
        self.assertEqual(join_res.status_code, 200)
        attr = join_res.data["analytics_attribution"]
        self.assertIsNone(attr["invite_id"])
        self.assertEqual(attr["join_method"], "manual_code")
        self.assertFalse(attr["is_new_user"])

        inv = SessionInvitation.objects.get(invite_id="inv_ret_33333")
        self.assertIsNone(inv.joined_at)
        join_attr = SessionJoinAttribution.objects.get(session_id=room["id"])
        self.assertEqual(join_attr.join_method, "manual_code")
        self.assertFalse(join_attr.is_new_user)

    def test_failed_join_and_malformed_invite_id_never_break_room_join(self):
        host, host_token = self._create_user_with_token("host_err@example.com", "StrongPass123!")
        friend_one, friend_one_token = self._create_user_with_token("f1@example.com", "StrongPass123!")
        friend_two, friend_two_token = self._create_user_with_token("f2@example.com", "StrongPass123!")

        self.client.credentials(HTTP_AUTHORIZATION=f"Token {host_token.key}")
        room = self.client.post("/api/sessions/create/", {}, format="json").data

        # Friend 1 joins with invalid/malformed invite_id -> join MUST still succeed seamlessly
        c1 = APIClient()
        c1.credentials(HTTP_AUTHORIZATION=f"Token {friend_one_token.key}")
        ok_join = c1.post(
            "/api/sessions/join/",
            {"code": room["code"], "invite_id": "bad!@#$", "join_method": "invite_link"},
            format="json",
        )
        self.assertEqual(ok_join.status_code, 200)

        # Friend 2 attempts full room -> 409 conflict preserved
        c2 = APIClient()
        c2.credentials(HTTP_AUTHORIZATION=f"Token {friend_two_token.key}")
        full_join = c2.post(
            "/api/sessions/join/",
            {"code": room["code"], "invite_id": "inv_missing", "join_method": "invite_link"},
            format="json",
        )
        self.assertEqual(full_join.status_code, 409)

        # Bad code -> 404 preserved
        bad_code = c2.post(
            "/api/sessions/join/",
            {"code": "ZZZZZZ", "join_method": "manual_code"},
            format="json",
        )
        self.assertEqual(bad_code.status_code, 404)

    def test_k_factor_and_quality_adjusted_k_factor_definitions(self):
        # 2 creators:
        # Creator A sends 2 invites, 1 joins and room ends with a match (quality join)
        # Creator B sends 2 invites, 1 joins and room ends with 0 matches (non-quality join)
        host_a, token_a = self._create_user_with_token("ca@example.com", "StrongPass123!")
        host_b, token_b = self._create_user_with_token("cb@example.com", "StrongPass123!")
        guest_a, gtoken_a = self._create_user_with_token("ga@example.com", "StrongPass123!")
        guest_b, gtoken_b = self._create_user_with_token("gb@example.com", "StrongPass123!")

        movie = Movie.objects.create(tmdb_id=99002, title="Matched Film")

        ca = APIClient()
        ca.credentials(HTTP_AUTHORIZATION=f"Token {token_a.key}")
        room_a = ca.post("/api/sessions/create/", {}, format="json").data
        ca.post(f"/api/sessions/{room_a['id']}/invitations/", {"channel": "whatsapp", "invite_id": "k_a_111111"}, format="json")
        ca.post(f"/api/sessions/{room_a['id']}/invitations/", {"channel": "copy_link", "invite_id": "k_a_222222"}, format="json")

        ga = APIClient()
        ga.credentials(HTTP_AUTHORIZATION=f"Token {gtoken_a.key}")
        ga.post("/api/sessions/join/", {"code": room_a["code"], "invite_id": "k_a_111111", "join_method": "invite_link"}, format="json")
        Match.objects.create(session_id=room_a["id"], movie=movie)
        ca.post("/api/sessions/end/", {"session_id": room_a["id"]}, format="json")

        cb = APIClient()
        cb.credentials(HTTP_AUTHORIZATION=f"Token {token_b.key}")
        room_b = cb.post("/api/sessions/create/", {}, format="json").data
        cb.post(f"/api/sessions/{room_b['id']}/invitations/", {"channel": "whatsapp", "invite_id": "k_b_111111"}, format="json")
        cb.post(f"/api/sessions/{room_b['id']}/invitations/", {"channel": "web_share", "invite_id": "k_b_222222"}, format="json")

        gb = APIClient()
        gb.credentials(HTTP_AUTHORIZATION=f"Token {gtoken_b.key}")
        gb.post("/api/sessions/join/", {"code": room_b["code"], "invite_id": "k_b_222222", "join_method": "invite_link"}, format="json")
        cb.post("/api/sessions/end/", {"session_id": room_b["id"]}, format="json")

        metrics = compute_k_factor_metrics()
        # 4 invitations sent / 2 creators = 2.0 invites/creator
        # 2 successful joins / 4 invitations = 0.5 invite_conversion
        # k_factor = 2.0 * 0.5 = 1.0
        # 1 completed matched join / 4 invitations = 0.25 => quality_adjusted_k_factor = 0.5
        self.assertEqual(metrics["creators_count"], 2)
        self.assertEqual(metrics["invitations_sent"], 4)
        self.assertEqual(metrics["successful_joins"], 2)
        self.assertEqual(metrics["quality_adjusted_joins"], 1)
        self.assertAlmostEqual(metrics["invites_per_creator"], 2.0, places=4)
        self.assertAlmostEqual(metrics["invite_conversion"], 0.5, places=4)
        self.assertAlmostEqual(metrics["k_factor"], 1.0, places=4)
        self.assertAlmostEqual(metrics["quality_adjusted_k_factor"], 0.5, places=4)
        self.assertAlmostEqual(metrics["invited_friend_completion_with_match_rate"], 0.5, places=4)

        # Staff-only API check: non-staff rejected, staff succeeds
        self.assertEqual(ca.get("/api/analytics/k-factor/").status_code, 403)
        admin = User.objects.create_superuser("staff_k", "staff@example.com", "AdminPass123!")
        admin_tok = Token.objects.create(user=admin)
        ca.credentials(HTTP_AUTHORIZATION=f"Token {admin_tok.key}")
        staff_res = ca.get("/api/analytics/k-factor/")
        self.assertEqual(staff_res.status_code, 200)
        self.assertAlmostEqual(staff_res.data["k_factor"], 1.0, places=4)

    def test_account_deletion_scrubs_analytics_identity_and_invitations(self):
        host, host_token = self._create_user_with_token("del_host@example.com", "DeletePass123!")
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {host_token.key}")
        self.client.post("/api/analytics/acquisition/", {"source": "reddit"}, format="json")
        room = self.client.post("/api/sessions/create/", {}, format="json").data
        self.client.post(
            f"/api/sessions/{room['id']}/invitations/",
            {"channel": "whatsapp", "invite_id": "inv_del_4444"},
            format="json",
        )

        self.assertTrue(AnalyticsIdentity.objects.filter(user=host).exists())
        self.assertTrue(AccountAcquisition.objects.filter(user=host).exists())

        del_res = self.client.delete(
            "/api/users/delete-account/",
            {"password": "DeletePass123!"},
            format="json",
        )
        self.assertEqual(del_res.status_code, 200)
        self.assertFalse(AnalyticsIdentity.objects.exists())
        self.assertFalse(AccountAcquisition.objects.exists())
        # Host-owned sessions cascade-delete along with their invitation records
        self.assertFalse(SessionInvitation.objects.filter(invite_id="inv_del_4444").exists())

        # Also verify when a JOINED guest deletes their account, host's room & invitation remain,
        # while the deleted guest's identifiers are scrubbed cleanly.
        host2, host2_tok = self._create_user_with_token("h2_del@example.com", "DeletePass123!")
        guest2, guest2_tok = self._create_user_with_token("g2_del@example.com", "DeletePass123!")
        c_h2 = APIClient()
        c_h2.credentials(HTTP_AUTHORIZATION=f"Token {host2_tok.key}")
        room2 = c_h2.post("/api/sessions/create/", {}, format="json").data
        c_h2.post(
            f"/api/sessions/{room2['id']}/invitations/",
            {"channel": "whatsapp", "invite_id": "inv_del_guest"},
            format="json",
        )
        c_g2 = APIClient()
        c_g2.credentials(HTTP_AUTHORIZATION=f"Token {guest2_tok.key}")
        c_g2.post(
            "/api/sessions/join/",
            {"code": room2["code"], "invite_id": "inv_del_guest", "join_method": "invite_link"},
            format="json",
        )
        guest2_id = guest2.id
        self.assertTrue(SessionInvitation.objects.filter(invite_id="inv_del_guest", joined_user_id=guest2_id).exists())
        c_g2.delete("/api/users/delete-account/", {"password": "DeletePass123!"}, format="json")
        self.assertFalse(AnalyticsIdentity.objects.filter(user_id=guest2_id).exists())
        self.assertFalse(SessionInvitation.objects.filter(joined_user_id=guest2_id).exists())

    def test_opt_out_header_blocks_all_backend_attribution_including_guest_provisioning(self):
        opt_out_headers = {"HTTP_X_ANALYTICS_OPT_OUT": "1"}

        host_prov = self.client.post("/api/auth/guest-provision/", {}, format="json", **opt_out_headers)
        self.assertEqual(host_prov.status_code, 201)
        self.assertIsNone(host_prov.data["user"]["analytics_id"])

        host_client = APIClient()
        host_client.credentials(HTTP_AUTHORIZATION=f"Token {host_prov.data['token']}")

        acq_res = host_client.post(
            "/api/analytics/acquisition/",
            {"source": "reddit", "medium": "social"},
            format="json",
            **opt_out_headers,
        )
        self.assertEqual(acq_res.status_code, 200)
        self.assertTrue(acq_res.data["opted_out"])

        room_res = host_client.post("/api/sessions/create/", {}, format="json", **opt_out_headers)
        self.assertEqual(room_res.status_code, 201)
        self.assertIsNone(room_res.data["room_ref"])

        inv_res = host_client.post(
            f"/api/sessions/{room_res.data['id']}/invitations/",
            {"channel": "whatsapp", "invite_id": "inv_opted_out_1"},
            format="json",
            **opt_out_headers,
        )
        self.assertEqual(inv_res.status_code, 200)
        self.assertTrue(inv_res.data["opted_out"])

        open_res = APIClient().post("/api/analytics/invites/inv_opted_out_1/open/", {}, format="json", **opt_out_headers)
        self.assertEqual(open_res.status_code, 200)
        self.assertTrue(open_res.data["opted_out"])

        guest_prov = APIClient().post("/api/auth/guest-provision/", {}, format="json", **opt_out_headers)
        self.assertEqual(guest_prov.status_code, 201)
        self.assertIsNone(guest_prov.data["user"]["analytics_id"])

        guest_client = APIClient()
        guest_client.credentials(HTTP_AUTHORIZATION=f"Token {guest_prov.data['token']}")
        join_res = guest_client.post(
            "/api/sessions/join/",
            {"code": room_res.data["code"], "invite_id": "inv_opted_out_1", "join_method": "invite_link"},
            format="json",
            **opt_out_headers,
        )
        self.assertEqual(join_res.status_code, 200)
        self.assertNotIn("analytics_attribution", join_res.data)
        self.assertIsNone(join_res.data["room_ref"])

        self.assertEqual(AnalyticsIdentity.objects.count(), 0)
        self.assertEqual(AccountAcquisition.objects.count(), 0)
        self.assertEqual(RoomAnalyticsRef.objects.count(), 0)
        self.assertEqual(SessionInvitation.objects.count(), 0)
        self.assertEqual(SessionJoinAttribution.objects.count(), 0)

    def test_invite_preview_redirect_preserves_ch_and_inv_params_cleanly(self):
        host, host_token = self._create_user_with_token("redir_host@example.com", "StrongPass123!")
        c = APIClient()
        c.credentials(HTTP_AUTHORIZATION=f"Token {host_token.key}")
        room = c.post("/api/sessions/create/", {}, format="json").data

        # Regular browser redirect preserves ch & inv only (ignores sensitive query params)
        redir = self.client.get(
            f"/j/{room['code']}/?ch=wa&inv=inv_redir_12&email=leak@example.com",
            HTTP_USER_AGENT="Mozilla/5.0",
        )
        self.assertEqual(redir.status_code, 302)
        location = redir["Location"]
        self.assertIn(f"/join/{room['code']}", location)
        self.assertIn("ch=wa", location)
        self.assertIn("inv=inv_redir_12", location)
        self.assertNotIn("leak@example.com", location)

        # Crawler receives rich OG tags with base og:url stripped of inv/ch query params
        bot = self.client.get(
            f"/j/{room['code']}/?ch=wa&inv=inv_redir_12",
            HTTP_USER_AGENT="WhatsApp/2.23",
        )
        self.assertEqual(bot.status_code, 200)
        html = bot.content.decode("utf-8")
        self.assertIn("og:url", html)

    def test_anonymized_invitations_do_not_break_remaining_history_or_k_factor(self):
        host_keep, tok_keep = self._create_user_with_token("keep_h@example.com", "StrongPass123!")
        guest_keep, tok_g_keep = self._create_user_with_token("keep_g@example.com", "StrongPass123!")
        host_del, tok_del = self._create_user_with_token("anon_h@example.com", "StrongPass123!")

        movie = Movie.objects.create(tmdb_id=99055, title="Archive Film")

        ck = APIClient()
        ck.credentials(HTTP_AUTHORIZATION=f"Token {tok_keep.key}")
        r_keep = ck.post("/api/sessions/create/", {}, format="json").data
        ck.post(f"/api/sessions/{r_keep['id']}/invitations/", {"channel": "whatsapp", "invite_id": "inv_keep_1"}, format="json")

        cg = APIClient()
        cg.credentials(HTTP_AUTHORIZATION=f"Token {tok_g_keep.key}")
        cg.post("/api/sessions/join/", {"code": r_keep["code"], "invite_id": "inv_keep_1", "join_method": "invite_link"}, format="json")
        Match.objects.create(session_id=r_keep["id"], movie=movie)
        ck.post("/api/sessions/end/", {"session_id": r_keep["id"]}, format="json")

        # Create a second session where creator is scrubbed (both creator & creator_analytics_id nulled)
        cd = APIClient()
        cd.credentials(HTTP_AUTHORIZATION=f"Token {tok_del.key}")
        r_anon = cd.post("/api/sessions/create/", {}, format="json").data
        cd.post(f"/api/sessions/{r_anon['id']}/invitations/", {"channel": "copy_link", "invite_id": "inv_anon_1"}, format="json")
        SessionInvitation.objects.filter(invite_id="inv_anon_1").update(creator=None, creator_analytics_id=None)

        # Aggregate metrics must count both creators without throwing or returning 0 invites_per_creator
        metrics = compute_k_factor_metrics()
        self.assertEqual(metrics["creators_count"], 2)
        self.assertEqual(metrics["invitations_sent"], 2)
        self.assertEqual(metrics["successful_joins"], 1)
        self.assertAlmostEqual(metrics["k_factor"], 0.5, places=4)

        # Delete host_del cleanly; remaining host_keep's room history and aggregate K-factor remain intact
        cd.delete("/api/users/delete-account/", {"password": "StrongPass123!"}, format="json")
        history_res = ck.get("/api/sessions/history/")
        self.assertEqual(history_res.status_code, 200)
        self.assertEqual(len(history_res.data["history"]), 1)
        self.assertEqual(history_res.data["history"][0]["session_id"], r_keep["id"])

        post_del_metrics = compute_k_factor_metrics()
        self.assertEqual(post_del_metrics["creators_count"], 1)
        self.assertEqual(post_del_metrics["successful_joins"], 1)
        self.assertAlmostEqual(post_del_metrics["k_factor"], 1.0, places=4)
