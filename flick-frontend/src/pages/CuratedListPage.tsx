import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { trackEvent } from "../lib/analytics";

interface ListMovie {
  title: string;
  year: string;
  runtime: string;
  genre: string;
  pitch: string;
}

interface CuratedListConfig {
  slug: string;
  badge: string;
  title: string;
  description: string;
  movies: ListMovie[];
}

const CURATED_LISTS: Record<string, CuratedListConfig> = {
  "hindi-thrillers-date-night": {
    slug: "hindi-thrillers-date-night",
    badge: "Date Night Picks",
    title: "5 Hindi Thrillers for Date Night",
    description:
      "Tight pacing, zero filler, and endings you'll talk about after the credits. Swipe these together on Flick to lock tonight's pick in under 2 minutes.",
    movies: [
      {
        title: "Andhadhun",
        year: "2018",
        runtime: "2h 19m",
        genre: "Dark Comedy Thriller",
        pitch: "A blind pianist witnesses a murder he isn't supposed to see—and every twist after that keeps you guessing.",
      },
      {
        title: "Drishyam",
        year: "2015",
        runtime: "2h 43m",
        genre: "Crime Mystery",
        pitch: "An ordinary father uses his love of cinema to build an airtight alibi when his family is cornered.",
      },
      {
        title: "Talaash",
        year: "2012",
        runtime: "2h 20m",
        genre: "Neo-Noir Mystery",
        pitch: "A grieving Mumbai cop investigates a late-night car crash that pulls him into the city's quietest secrets.",
      },
      {
        title: "Kahaani",
        year: "2012",
        runtime: "2h 02m",
        genre: "Mystery Thriller",
        pitch: "A pregnant woman arrives in Kolkata during Durga Puja searching for her missing husband—and nothing adds up.",
      },
      {
        title: "Raat Akeli Hai",
        year: "2020",
        runtime: "2h 29m",
        genre: "Whodunit",
        pitch: "A newlywed landlord is murdered on his wedding night, and every family member in the mansion has a motive.",
      },
    ],
  },
  "bollywood-vs-hollywood-weekend": {
    slug: "bollywood-vs-hollywood-weekend",
    badge: "Weekend Showdown",
    title: "Bollywood vs Hollywood: Weekend Crowd-Pleasers",
    description:
      "Can't agree whether it's a Bollywood night or a Hollywood night? Start a 2-person Flick room and let your swipes decide.",
    movies: [
      {
        title: "Zindagi Na Milegi Dobara",
        year: "2011",
        runtime: "2h 35m",
        genre: "Drama • Adventure",
        pitch: "Three friends take a bachelor road trip across Spain that quietly reshapes how they see life.",
      },
      {
        title: "Knives Out",
        year: "2019",
        runtime: "2h 10m",
        genre: "Mystery Comedy",
        pitch: "A sharp, funny modern whodunit where a wealthy crime novelist's entire family is a suspect.",
      },
      {
        title: "3 Idiots",
        year: "2009",
        runtime: "2h 50m",
        genre: "Comedy Drama",
        pitch: "Two friends search for their long-lost college mate while reliving the chaos that changed them.",
      },
      {
        title: "The Grand Budapest Hotel",
        year: "2014",
        runtime: "1h 39m",
        genre: "Capers • Comedy",
        pitch: "A legendary concierge and his lobby boy get tangled in a stolen-painting inheritance caper.",
      },
    ],
  },
  "feel-good-comedies-friends": {
    slug: "feel-good-comedies-friends",
    badge: "Group Watch",
    title: "Feel-Good Comedies for Group Movie Night",
    description:
      "Zero heavy drama, maximum laughs—built for 2 to 4 friends trying to pick something fast.",
    movies: [
      {
        title: "Hera Pheri",
        year: "2000",
        runtime: "2h 36m",
        genre: "Classic Comedy",
        pitch: "Three broke roommates stumble into a wrong-number ransom call and turn it into pure chaos.",
      },
      {
        title: "Game Night",
        year: "2018",
        runtime: "1h 40m",
        genre: "Action Comedy",
        pitch: "A weekly couples game night spirals into a real-life kidnapping mystery where nobody knows what's staged.",
      },
      {
        title: "Chhichhore",
        year: "2019",
        runtime: "2h 23m",
        genre: "Comedy Drama",
        pitch: "A group of college hostel underdogs reunite years later to prove that losing doesn't define you.",
      },
      {
        title: "Palm Springs",
        year: "2020",
        runtime: "1h 30m",
        genre: "Sci-Fi Rom-Com",
        pitch: "Two wedding guests get stuck reliving the same desert wedding day on repeat.",
      },
    ],
  },
};

export default function CuratedListPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const list = (slug && CURATED_LISTS[slug]) || CURATED_LISTS["hindi-thrillers-date-night"];

  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistJoined, setWaitlistJoined] = useState(() => {
    try {
      return localStorage.getItem("flick_founders_waitlist_joined") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.title = `${list.title} — Flick`;
    trackEvent("seo_list_viewed", { list_slug: list.slug });
  }, [list.slug, list.title]);

  const handleWaitlistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitlistEmail.trim()) return;
    trackEvent("founders_pass_waitlist_signup", {
      source: `list_${list.slug}`,
      has_email: true,
    });
    try {
      localStorage.setItem("flick_founders_waitlist_joined", "1");
    } catch {
      // Ignore storage errors
    }
    setWaitlistJoined(true);
    setWaitlistEmail("");
  };

  return (
    <div className="min-h-screen bg-[#0B0E0C] text-[#F7F4EF] px-5 py-10">
      <div className="max-w-3xl mx-auto space-y-10">
        <header className="flex items-center justify-between border-b border-white/10 pb-5">
          <Link to="/" className="text-xl font-bold tracking-tight text-white">
            Flick
          </Link>
          <button
            type="button"
            onClick={() => {
              trackEvent("seo_list_swipe_clicked", { list_slug: list.slug, placement: "header" });
              navigate("/create");
            }}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold transition cursor-pointer"
          >
            Start a Room
          </button>
        </header>

        <section className="space-y-4">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-orange-500/15 text-orange-300 border border-orange-500/30">
            {list.badge}
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            {list.title}
          </h1>
          <p className="text-base sm:text-lg text-stone-300 leading-relaxed">
            {list.description}
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                trackEvent("seo_list_swipe_clicked", { list_slug: list.slug, placement: "hero" });
                navigate("/create");
              }}
              className="px-6 py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-semibold text-sm transition cursor-pointer"
            >
              Swipe this with a friend →
            </button>
            <Link
              to="/solo-quick-pick"
              className="px-5 py-3 rounded-xl border border-white/15 hover:bg-white/5 text-stone-200 font-semibold text-sm transition"
            >
              Try Solo Quick Pick
            </Link>
          </div>
        </section>

        <section className="space-y-4">
          {list.movies.map((movie, idx) => (
            <article
              key={movie.title}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-2"
            >
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-xl font-bold text-white">
                  {String(idx + 1).padStart(2, "0")}. {movie.title}
                </h2>
                <span className="text-xs font-semibold text-orange-300 shrink-0">
                  {movie.year} • {movie.runtime}
                </span>
              </div>
              <p className="text-xs uppercase tracking-wider text-stone-400 font-semibold">
                {movie.genre}
              </p>
              <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
                {movie.pitch}
              </p>
            </article>
          ))}
        </section>

        {/* Founders Pass Waitlist (no payments) */}
        <section className="rounded-2xl border border-orange-500/25 bg-orange-500/[0.06] p-6 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-orange-300">
            Founders Pass Waitlist
          </p>
          <h3 className="text-xl font-bold">
            Want unlimited group rooms, custom lists, and ad-free movie nights?
          </h3>
          <p className="text-sm text-stone-300">
            Join the early-access waitlist—no payment required. We'll reach out when Founders Pass opens.
          </p>
          {waitlistJoined ? (
            <p className="text-sm font-semibold text-emerald-400">
              You're on the Founders Pass waitlist. Thanks for supporting Flick!
            </p>
          ) : (
            <form onSubmit={handleWaitlistSubmit} className="flex flex-col sm:flex-row gap-3 pt-1">
              <input
                type="email"
                required
                value={waitlistEmail}
                onChange={(e) => setWaitlistEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-orange-500"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold transition cursor-pointer"
              >
                Join Waitlist
              </button>
            </form>
          )}
        </section>

        <footer className="border-t border-white/10 pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-stone-400">
          <span>Movie metadata powered by TMDB.</span>
          <div className="flex flex-wrap gap-4">
            {Object.values(CURATED_LISTS).map((item) => (
              <Link key={item.slug} to={`/lists/${item.slug}`} className="hover:text-white underline underline-offset-4">
                {item.title}
              </Link>
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
}
