"use client";
import { useEffect, useState } from "react";
import SponsorCard from "@/components/SponsorCard";
import { activeSponsors, SPONSORS, type Placement, type SponsorUi } from "@/lib/sponsors";
import { remoteSettings } from "@/lib/remote-settings";

export default function SponsorGrid({ ui, placement }: { ui: SponsorUi; placement: Placement }) {
  const [sponsors, setSponsors] = useState(SPONSORS);

  useEffect(() => {
    let alive = true;
    remoteSettings().then((settings) => {
      if (alive && Array.isArray(settings.sponsors)) setSponsors(activeSponsors(settings.sponsors));
    });
    return () => { alive = false; };
  }, []);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {sponsors.map((sponsor) => <SponsorCard key={sponsor.id} sponsor={sponsor} ui={ui} placement={placement} />)}
    </div>
  );
}
