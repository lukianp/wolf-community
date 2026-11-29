import { useState } from "react";

const stars = [
  { name: "Saab", role: "Channel co-owner", quote: "WOLF taught me communication comes in countless forms." },
  { name: "Shod", role: "Verified gaming channel owner", quote: "WOLF is where you find everything under one icon." },
  { name: "Ostora", role: "Verified gaming channel owner", quote: "Unmatched experience combining fun and communication." },
];

export default function WolfStars() {
  const [joined, setJoined] = useState(false);
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 text-white p-8">
        <h1 className="text-3xl font-extrabold">🌟 WOLFStars</h1>
        <p className="mt-2 opacity-90">An initiative dedicated to launching in-app content creators into real-life stars. 100 WOLFStars create diverse daily content.</p>
        <button onClick={() => setJoined(true)} className="mt-4 btn-vip">
          {joined ? "Registered ✓" : "Register Interest"}
        </button>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stars.map((s) => (
          <div key={s.name} className="card">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white font-bold">
                {s.name[0]}
              </div>
              <div>
                <div className="font-semibold">{s.name}</div>
                <div className="text-xs text-gray-500">{s.role}</div>
              </div>
            </div>
            <p className="text-sm text-gray-600 mt-3 italic">"{s.quote}"</p>
          </div>
        ))}
      </div>

      <div className="card">
        <h2 className="font-bold mb-2">Programme Benefits</h2>
        <ul className="space-y-2 text-sm text-gray-700">
          <li>✅ Revenue share as popularity grows</li>
          <li>✅ Exclusive creator tools and analytics</li>
          <li>✅ Priority support and verification</li>
          <li>✅ Featured placement in Discover</li>
          <li>✅ Access to creator-only channels and lounges</li>
        </ul>
      </div>
    </div>
  );
}
