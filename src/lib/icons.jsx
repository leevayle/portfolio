import {
  Anchor, Briefcase, Camera, Code, Film, Globe, Heart, Image, Layers, LayoutTemplate, Mail,
  Megaphone, Mic, Monitor, PenTool, Palette, Printer, Rocket, Search, ShoppingBag, Smartphone,
  Sparkles, Star, TrendingUp, Video,
} from 'lucide-react';

// Icons offered in the admin's service editor. Keys are what gets saved.
export const ICONS = {
  layout: { label: 'Layout', Icon: LayoutTemplate },
  megaphone: { label: 'Megaphone', Icon: Megaphone },
  layers: { label: 'Layers', Icon: Layers },
  anchor: { label: 'Anchor', Icon: Anchor },
  video: { label: 'Video', Icon: Video },
  smartphone: { label: 'Phone', Icon: Smartphone },
  camera: { label: 'Camera', Icon: Camera },
  code: { label: 'Code', Icon: Code },
  palette: { label: 'Palette', Icon: Palette },
  pen: { label: 'Pen', Icon: PenTool },
  image: { label: 'Image', Icon: Image },
  film: { label: 'Film', Icon: Film },
  globe: { label: 'Globe', Icon: Globe },
  search: { label: 'Search', Icon: Search },
  growth: { label: 'Growth', Icon: TrendingUp },
  mail: { label: 'Mail', Icon: Mail },
  sparkles: { label: 'Sparkles', Icon: Sparkles },
  rocket: { label: 'Rocket', Icon: Rocket },
  monitor: { label: 'Monitor', Icon: Monitor },
  briefcase: { label: 'Briefcase', Icon: Briefcase },
  heart: { label: 'Heart', Icon: Heart },
  star: { label: 'Star', Icon: Star },
  shopping: { label: 'Shopping bag', Icon: ShoppingBag },
  print: { label: 'Printer', Icon: Printer },
  mic: { label: 'Microphone', Icon: Mic },
};

export function ServiceIcon({ name, size = 36, ...rest }) {
  const Icon = (ICONS[name] || ICONS.sparkles).Icon;
  return <Icon size={size} strokeWidth={1.5} aria-hidden="true" {...rest} />;
}
