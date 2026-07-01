export interface Region {
  id: string;
  name: string;
  coordinates: [number, number][];
  area: number;
  createdAt: string;
}

export interface SatelliteImage {
  id: string;
  regionId: string;
  date: string;
  cloudCover: number;
  imageUrl: string;
  metadata: Record<string, unknown>;
}

export interface ChangeDetection {
  id: string;
  regionId: string;
  previousImageId: string;
  currentImageId: string;
  vegetationChange: number;
  waterChange: number;
  urbanChange: number;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  detectedAt: string;
}

export interface Report {
  id: string;
  regionId: string;
  changeId: string;
  title: string;
  summary: string;
  content: string;
  riskLevel: string;
  recommendations: string[];
  generatedAt: string;
}

export interface Alert {
  id: string;
  regionId: string;
  type: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  message: string;
  read: boolean;
  createdAt: string;
}

export interface DashboardStats {
  totalRegions: number;
  totalChanges: number;
  activeAlerts: number;
  totalReports: number;
}

export interface ChartData {
  name: string;
  value: number;
  [key: string]: string | number;
}

export interface WeatherRecord {
  date: string;
  temp_max: number | null;
  temp_min: number | null;
  precipitation: number | null;
  wind_speed: number | null;
  humidity: number | null;
}

export interface WeatherCurrent {
  region_id: number;
  temperature: number;
  humidity: number;
  wind_speed: number;
  condition: string;
  icon: string;
}