import type { IconType } from "react-icons";
import {
  FaHandsHelping,
  FaLeaf,
  FaUsers,
  FaBookOpen,
  FaHandshake,
  FaSeedling,
  FaHeart,
  FaShieldAlt,
  FaChartLine,
  FaGlobe,
  FaLightbulb,
} from "react-icons/fa";

export interface ApproachIconOption {
  key: string;
  label: string;
  Icon: IconType;
}

export const APPROACH_ICONS: Record<string, IconType> = {
  hands: FaHandsHelping,
  leaf: FaLeaf,
  users: FaUsers,
  book: FaBookOpen,
  handshake: FaHandshake,
  seedling: FaSeedling,
  heart: FaHeart,
  shield: FaShieldAlt,
  chart: FaChartLine,
  globe: FaGlobe,
  lightbulb: FaLightbulb,
};

export const APPROACH_ICON_OPTIONS: ApproachIconOption[] = [
  { key: "hands", label: "Kemitraan", Icon: FaHandsHelping },
  { key: "handshake", label: "Kerja Sama", Icon: FaHandshake },
  { key: "leaf", label: "Lingkungan", Icon: FaLeaf },
  { key: "seedling", label: "Tumbuh", Icon: FaSeedling },
  { key: "users", label: "Sosial", Icon: FaUsers },
  { key: "heart", label: "Kepedulian", Icon: FaHeart },
  { key: "book", label: "Pengetahuan", Icon: FaBookOpen },
  { key: "shield", label: "Perlindungan", Icon: FaShieldAlt },
  { key: "chart", label: "Data / Statistik", Icon: FaChartLine },
  { key: "globe", label: "Global", Icon: FaGlobe },
  { key: "lightbulb", label: "Ide", Icon: FaLightbulb },
];