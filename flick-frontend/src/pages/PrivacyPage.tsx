import React from "react";
import { useNavigate } from "react-router-dom";
import CinemaHeader from "../components/CinemaHeader";
import BottomNav from "../components/BottomNav";

export default function PrivacyPage() {
  const navigate = useNavigate();

  return (
    <div className="bg-background font-sans text-foreground min-h-screen flex flex-col antialiased">

      {/* Header */}
      <CinemaHeader
        current="profile"
        title="Privacy Policy"
        subtitle="Data Stewardship"
        onBack={() => {
          if (window.history.length > 1) navigate(-1);
          else navigate("/profile");
        }}
      />

      <div className="w-full max-w-2xl mx-auto flex-1 flex flex-col px-4 sm:px-6 py-6 pb-24 md:pb-12">
        <main className="flex-1 overflow-y-auto">

          <div className="flex items-center gap-3.5 mb-6 pb-4 border-b border-border/60">
            <div className="size-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">shield</span>
            </div>
            <div>
              <h2 className="font-editorial text-xl font-bold">Data Stewardship Policy</h2>
              <p className="text-xs text-foreground-secondary">Last updated: March 2026</p>
            </div>
          </div>

          {/* TL;DR box */}
          <div className="mb-6 p-4 rounded-xl bg-surface border border-primary/20 shadow-xs">
            <p className="text-xs font-semibold text-primary uppercase tracking-widest mb-1">Principles</p>
            <p className="text-sm text-foreground leading-relaxed">
              We retain the data needed to run your movie rooms, save your watchlist, and measure whether invitations turn into completed movie nights. We do not run commercial ad networks or share your email address with analytics providers.
            </p>
          </div>

          <div className="flex flex-col gap-6 text-sm text-foreground-secondary leading-relaxed">

            <Section title="1. Information Collected">
              <p className="mb-2">We process the following data attributes:</p>
              <div className="flex flex-col gap-2">
                <DataItem icon="person" label="Member Credentials" desc="Email address, username, and securely hashed passwords (or an anonymous guest recovery credential)." />
                <DataItem icon="movie" label="Room Activity" desc="Movie selections, room codes, invitations, join attribution, and match records." />
                <DataItem icon="devices" label="Product & Invite Measurement" desc="Opaque random analytics identifiers (never your email, username, account ID, or raw room code), sanitized page paths without query strings, optional first-touch campaign/referrer source, invite channel (WhatsApp, copied link, copied code, or device share), and room completion outcomes." />
              </div>
            </Section>

            <Section title="2. Purpose of Processing">
              <ul className="list-disc pl-5 flex flex-col gap-1 text-foreground-secondary">
                <li>Sync real-time movie matching between participants in a room</li>
                <li>Deliver recommendation scoring attuned to user preferences</li>
                <li>Measure invite conversion and room completion across sharing channels using non-identifying references</li>
                <li>Dispatch transactional notices and optional web alerts</li>
              </ul>
            </Section>

            <Section title="3. Third-Party Integrations">
              <p>Flick interfaces with:</p>
              <ul className="list-disc pl-5 mt-1 flex flex-col gap-1 text-foreground-secondary">
                <li><strong className="text-foreground">TMDB</strong> — Film metadata and imagery</li>
                <li><strong className="text-foreground">Email Dispatchers</strong> — Transactional verification delivery</li>
                <li><strong className="text-foreground">PostHog</strong> — Product and invitation-funnel telemetry configured with autocapture, automatic pageviews, and session recording disabled, receiving only sanitized paths and random opaque identifiers</li>
              </ul>
            </Section>

            <Section title="4. Member Controls & Data Deletion">
              You can opt out of product and invite telemetry at any time in Account Security. You can permanently delete your account via Member Profile &gt; Account Security &gt; Terminate Account, which removes your credentials, opaque analytics mapping, and first-touch acquisition record, clears local browser attribution state, and unlinks your identity from room invitation logs.
            </Section>

            <Section title="5. Contact & Privacy Office">
              For privacy inquiries, data stewardship questions, or data rights requests, write to{" "}
              <a href="mailto:discoverflick@gmail.com" className="text-primary hover:underline">
                discoverflick@gmail.com
              </a>.
            </Section>

          </div>
        </main>
      </div>

      <BottomNav current="profile" />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="font-editorial text-sm font-bold text-foreground mb-1.5">{title}</h3>
      <div>{children}</div>
    </div>
  );
}

function DataItem({ icon, label, desc }: { icon: string; label: string; desc: string }) {
  return (
    <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-surface border border-border">
      <span className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.5">{icon}</span>
      <div>
        <p className="font-semibold text-foreground text-sm">{label}</p>
        <p className="text-xs text-foreground-secondary">{desc}</p>
      </div>
    </div>
  );
}
