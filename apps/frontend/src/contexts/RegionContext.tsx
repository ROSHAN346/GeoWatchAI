"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { api } from "@/lib/api";

interface Region {
  id: string;
  name: string;
  lat: number;
  lng: number;
  [key: string]: any;
}

interface RegionContextType {
  selectedRegion: Region | null;
  regions: Region[];
  setSelectedRegion: (region: Region) => void;
}

const RegionContext = createContext<RegionContextType>({
  selectedRegion: null,
  regions: [],
  setSelectedRegion: () => {},
});

export function RegionProvider({ children }: { children: ReactNode }) {
  const [selectedRegion, setSelectedRegion] = useState<Region | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);

  useEffect(() => {
    api.regions
      .list()
      .then((data: Region[]) => {
        setRegions(data);
        if (data.length > 0 && !selectedRegion) {
          setSelectedRegion(data[0]);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <RegionContext.Provider value={{ selectedRegion, regions, setSelectedRegion }}>
      {children}
    </RegionContext.Provider>
  );
}

export function useRegion() {
  return useContext(RegionContext);
}
