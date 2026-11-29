"""
Privacy-safe attribution & K-factor measurement helpers.

Rules enforced here:
- All analytics IDs (`analytics_id`, `room_ref`, `invite_id`) are random opaque identifiers
  (UUID4 / URL-safe CSPRNG tokens), never DB primary keys, emails, usernames, or deterministic hashes.
- Tracking helpers observe existing auth/session flows and must never alter or block product behaviour.
"""

from datetime import timedelta
import re
import secrets
from typing import Any, Dict, Optional

from django.db import IntegrityError, models, transaction
from django.db.models import F
from django.utils import timezone

from core.models import (
    AccountAcquisition,
    AnalyticsIdentity,
    Match,
    RoomAnalyticsRef,
    Session,
    SessionInvitation,
    SessionJoinAttribution,
    Swipe,
    WatchlistItem,
)

VALID_INVITE_CHANNELS = frozenset(
    {"whatsapp", "copy_link", "web_share", "copy_code", "share_pass", "other"}
)
VALID_JOIN_METHODS = frozenset({"invite_link", "manual_code"})
_INVITE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{6,24}$")
_SAFE_TOKEN_RE = re.compile(r"[^A-Za-z0-9._:/-]+")


def sanitize_attribution_value(value: Any, max_len: int = 64) -> str:
    """Clean free-form UTM/channel/path metadata and reject email-like strings."""
    if not isinstance(value, str):
        return ""
    cleaned = value.strip().split("?")[0].split("#")[0].strip()
    if not cleaned or "@" in cleaned:
        return ""
    cleaned = _SAFE_TOKEN_RE.sub("_", cleaned)[:max_len]
    return cleaned.strip("_")


def normalize_channel(channel: Any) -> str:
    """Map channel labels to canonical invite channel values."""
    if not isinstance(channel, str):
        return "other"
    c = channel.strip().lower()
    aliases = {
        "wa": "whatsapp",
        "whatsapp": "whatsapp",
        "link": "copy_link",
        "copy_link": "copy_link",
        "share": "web_share",
        "web_share": "web_share",
        "code": "copy_code",
        "copy_code": "copy_code",
        "share_pass": "share_pass",
    }
    normalized = aliases.get(c, c)
    return normalized if normalized in VALID_INVITE_CHANNELS else "other"


def generate_opaque_invite_id() -> str:
    """Generate a random, URL-safe opaque invite identifier."""
    return secrets.token_urlsafe(9)[:12]


def get_or_create_analytics_id(user) -> Optional[str]:
    """Return a random opaque UUID string for `user`, stored outside auth credentials."""
    if not user or not getattr(user, "is_authenticated", False):
        return None
    existing = AnalyticsIdentity.objects.filter(user=user).values_list("analytics_id", flat=True).first()
    if existing:
        return str(existing)
    try:
        identity, _ = AnalyticsIdentity.objects.get_or_create(user=user)
        return str(identity.analytics_id)
    except IntegrityError:
        identity = AnalyticsIdentity.objects.get(user=user)
        return str(identity.analytics_id)


def get_or_create_room_ref(session: Session) -> str:
    """Return a random opaque UUID string identifying `session` for telemetry."""
    existing = RoomAnalyticsRef.objects.filter(session=session).values_list("room_ref", flat=True).first()
    if existing:
        return str(existing)
    try:
        ref, _ = RoomAnalyticsRef.objects.get_or_create(session=session)
        return str(ref.room_ref)
    except IntegrityError:
        ref = RoomAnalyticsRef.objects.get(session=session)
        return str(ref.room_ref)


def record_first_touch_acquisition(user, payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Persist first-touch acquisition metadata for a user exactly once.
    Subsequent calls preserve the original first touch.
    """
    if not user or not getattr(user, "is_authenticated", False):
        return {"recorded": False}

    existing = AccountAcquisition.objects.filter(user=user).first()
    if existing:
        return {
            "recorded": False,
            "already_present": True,
            "source": existing.source,
            "medium": existing.medium,
            "campaign": existing.campaign,
        }

    source = sanitize_attribution_value(payload.get("source"), 64)
    medium = sanitize_attribution_value(payload.get("medium"), 64)
    campaign = sanitize_attribution_value(payload.get("campaign"), 64)
    referrer_domain = sanitize_attribution_value(payload.get("referrer_domain"), 120).lower()
    landing_path = sanitize_attribution_value(payload.get("landing_path"), 120)

    # Strip dynamic codes/ids from landing_path if passed
    if landing_path.startswith("/join/"):
        landing_path = "/join/:code"
    elif landing_path.startswith("/j/"):
        landing_path = "/j/:code"

    if not any([source, medium, campaign, referrer_domain, landing_path]):
        return {"recorded": False, "empty": True}

    try:
        acq, created = AccountAcquisition.objects.get_or_create(
            user=user,
            defaults={
                "source": source,
                "medium": medium,
                "campaign": campaign,
                "referrer_domain": referrer_domain,
                "landing_path": landing_path,
            },
        )
    except IntegrityError:
        acq = AccountAcquisition.objects.get(user=user)
        created = False

    return {
        "recorded": created,
        "source": acq.source,
        "medium": acq.medium,
        "campaign": acq.campaign,
    }


def create_session_invitation(
    session: Session,
    creator,
    channel: str,
    client_invite_id: Optional[str] = None,
) -> SessionInvitation:
    """
    Create or retrieve a backend-linked invitation record for `session`.
    Supports multiple distinct invitations per room.
    """
    normalized_channel = normalize_channel(channel)
    room_ref = get_or_create_room_ref(session)
    creator_analytics_id = get_or_create_analytics_id(creator)
    acq = AccountAcquisition.objects.filter(user=creator).first()

    candidate_id = None
    if isinstance(client_invite_id, str):
        trimmed = client_invite_id.strip()
        if _INVITE_ID_RE.match(trimmed):
            candidate_id = trimmed

    if candidate_id:
        existing = SessionInvitation.objects.filter(invite_id=candidate_id).first()
        if existing:
            if existing.session_id == session.id and existing.creator_id == creator.id:
                return existing
            # Prevent cross-room/cross-user collisions by falling back to a fresh server token
            candidate_id = None

    for _ in range(5):
        inv_id = candidate_id or generate_opaque_invite_id()
        candidate_id = None
        try:
            return SessionInvitation.objects.create(
                invite_id=inv_id,
                session=session,
                room_ref=room_ref,
                creator=creator,
                creator_analytics_id=creator_analytics_id,
                channel=normalized_channel,
                creator_acq_source=acq.source if acq else "",
                creator_acq_medium=acq.medium if acq else "",
                creator_acq_campaign=acq.campaign if acq else "",
            )
        except IntegrityError:
            continue

    raise IntegrityError("Could not allocate unique invitation ID")


def record_invitation_opened(invite_id: str) -> Dict[str, Any]:
    """
    Record an invite open using only opaque identifiers.
    Safe for unauthenticated callers and crawlers.
    """
    if not isinstance(invite_id, str) or not _INVITE_ID_RE.match(invite_id.strip()):
        return {"valid": False}

    clean_id = invite_id.strip()
    now = timezone.now()
    with transaction.atomic():
        inv = SessionInvitation.objects.select_for_update().filter(invite_id=clean_id).first()
        if not inv:
            return {"valid": False}
        inv.opened_count = F("opened_count") + 1
        update_fields = ["opened_count"]
        if inv.opened_at is None:
            inv.opened_at = now
            update_fields.append("opened_at")
        inv.save(update_fields=update_fields)
        inv.refresh_from_db(fields=["opened_count", "opened_at", "channel", "room_ref"])

    return {
        "valid": True,
        "invite_id": inv.invite_id,
        "channel": inv.channel,
        "room_ref": str(inv.room_ref),
    }


def compute_is_net_new_user(user, current_session: Session) -> bool:
    """
    Determine from backend history whether `user` is genuinely new to Flick
    at the moment of joining `current_session`.
    """
    if not user or not getattr(user, "is_authenticated", False):
        return False

    has_prior_session = (
        Session.objects.filter(models.Q(host=user) | models.Q(guest=user))
        .exclude(pk=current_session.pk)
        .exists()
    )
    if has_prior_session:
        return False

    has_prior_swipes = Swipe.objects.filter(user=user).exclude(session=current_session).exists()
    if has_prior_swipes:
        return False

    has_watchlist = WatchlistItem.objects.filter(user=user).exists()
    if has_watchlist:
        return False

    joined_at = getattr(user, "date_joined", None)
    if joined_at and (timezone.now() - joined_at) > timedelta(hours=24):
        return False

    return True


def attribute_session_join(
    session: Session,
    joining_user,
    invite_id: Optional[str] = None,
    join_method: Optional[str] = None,
    channel: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Connect an authoritative session join back to a SessionInvitation (if opened via link)
    or record a manual-code join cleanly. Never raises into caller if optional fields are malformed.
    """
    room_ref = get_or_create_room_ref(session)
    joined_analytics_id = get_or_create_analytics_id(joining_user)
    is_new_user = compute_is_net_new_user(joining_user, session)

    method = join_method.strip().lower() if isinstance(join_method, str) else ""
    if method not in VALID_JOIN_METHODS:
        method = "invite_link" if invite_id else "manual_code"

    matched_inv = None
    if isinstance(invite_id, str) and _INVITE_ID_RE.match(invite_id.strip()):
        clean_inv_id = invite_id.strip()
        inv = SessionInvitation.objects.select_for_update().filter(
            invite_id=clean_inv_id,
            session=session,
        ).first()
        if inv:
            if inv.joined_user_id is None:
                inv.joined_user = joining_user
                inv.joined_analytics_id = joined_analytics_id
                inv.joined_at = timezone.now()
                inv.join_method = method
                inv.joined_is_new_user = is_new_user
                inv.save(
                    update_fields=[
                        "joined_user",
                        "joined_analytics_id",
                        "joined_at",
                        "join_method",
                        "joined_is_new_user",
                    ]
                )
            matched_inv = inv

    resolved_channel = (
        matched_inv.channel
        if matched_inv
        else (normalize_channel(channel) if channel else ("copy_code" if method == "manual_code" else "other"))
    )

    existing_join = SessionJoinAttribution.objects.filter(session=session).first()
    if not existing_join:
        SessionJoinAttribution.objects.create(
            session=session,
            invitation=matched_inv,
            joined_user=joining_user,
            joined_analytics_id=joined_analytics_id,
            join_method=method,
            channel=resolved_channel,
            is_new_user=is_new_user,
        )
    else:
        resolved_channel = existing_join.channel or resolved_channel
        method = existing_join.join_method or method
        is_new_user = existing_join.is_new_user

    return {
        "room_ref": room_ref,
        "invite_id": matched_inv.invite_id if matched_inv else None,
        "channel": resolved_channel,
        "join_method": method,
        "is_new_user": is_new_user,
        "joined_analytics_id": joined_analytics_id,
    }


def compute_k_factor_metrics(invitations_qs=None) -> Dict[str, Any]:
    """
    Compute canonical viral-loop metrics from backend-linked invitations:
    - invites_per_creator = invitations_sent / creators_count
    - invite_conversion = successful_joins / invitations_sent
    - k_factor = invites_per_creator * invite_conversion
    - quality_adjusted_k_factor = invites_per_creator * (completed_matched_joins / invitations_sent)
    """
    qs = invitations_qs if invitations_qs is not None else SessionInvitation.objects.all()
    invitations = list(qs.select_related("session"))

    invitations_sent = len(invitations)
    creator_keys = set()
    for inv in invitations:
        if inv.creator_id is not None:
            creator_keys.add(("user", inv.creator_id))
        elif inv.creator_analytics_id is not None:
            creator_keys.add(("anon", str(inv.creator_analytics_id)))
        elif inv.session_id is not None:
            creator_keys.add(("session", inv.session_id))

    creators_count = len(creator_keys)
    joined_invs = [inv for inv in invitations if inv.joined_at is not None]
    successful_joins = len(joined_invs)
    new_user_joins = sum(1 for inv in joined_invs if inv.joined_is_new_user)

    matched_session_ids = set(
        Match.objects.filter(
            session_id__in=[inv.session_id for inv in joined_invs if inv.session and inv.session.ended_at is not None]
        ).values_list("session_id", flat=True)
    )
    quality_adjusted_joins = sum(
        1 for inv in joined_invs if inv.session and inv.session.ended_at is not None and inv.session_id in matched_session_ids
    )

    invites_per_creator = (invitations_sent / creators_count) if creators_count > 0 else 0.0
    invite_conversion = (successful_joins / invitations_sent) if invitations_sent > 0 else 0.0
    k_factor = invites_per_creator * invite_conversion

    quality_conversion = (quality_adjusted_joins / invitations_sent) if invitations_sent > 0 else 0.0
    quality_adjusted_k_factor = invites_per_creator * quality_conversion
    completed_with_match_rate = (quality_adjusted_joins / successful_joins) if successful_joins > 0 else 0.0

    return {
        "creators_count": creators_count,
        "invitations_sent": invitations_sent,
        "successful_joins": successful_joins,
        "new_user_joins": new_user_joins,
        "quality_adjusted_joins": quality_adjusted_joins,
        "invites_per_creator": round(invites_per_creator, 4),
        "invite_conversion": round(invite_conversion, 4),
        "k_factor": round(k_factor, 4),
        "quality_adjusted_k_factor": round(quality_adjusted_k_factor, 4),
        "invited_friend_completion_with_match_rate": round(completed_with_match_rate, 4),
    }
