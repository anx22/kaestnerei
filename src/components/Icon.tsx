import {
  ArrowRight, ArrowUpRight, BookOpen, Bookmark, Box, Calendar, CalendarDays, Camera, ChevronLeft, ChevronRight,
  Clapperboard, Copy, Download, Film, Folder, GitPullRequest, House, Image as ImageIcon, Images, Link, LogOut,
  Menu, MessageSquareText, Music, Palette, Pencil, Pin, PinOff, Plus, Search, Server, Split, Star, StickyNote, Trash2,
  Type, Upload, X, type LucideIcon,
} from 'lucide-react';

/** Nur Icons, die wirklich gebraucht werden, damit der Bundle klein bleibt. */
const ICONS: Record<string, LucideIcon> = {
  'arrow-right': ArrowRight, 'arrow-up-right': ArrowUpRight, 'book-open': BookOpen, bookmark: Bookmark, box: Box,
  calendar: Calendar, 'calendar-days': CalendarDays, camera: Camera, 'chevron-left': ChevronLeft, 'chevron-right': ChevronRight,
  clapperboard: Clapperboard, copy: Copy, download: Download, film: Film, folder: Folder, 'git-pull-request': GitPullRequest,
  house: House, image: ImageIcon, images: Images, link: Link, 'log-out': LogOut, 'message-square-text': MessageSquareText,
  menu: Menu, music: Music, palette: Palette, pencil: Pencil, pin: Pin, 'pin-off': PinOff, plus: Plus, search: Search, server: Server,
  split: Split, star: Star, 'sticky-note': StickyNote, 'trash-2': Trash2, type: Type, upload: Upload, x: X,
};

export function Icon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  const C = ICONS[name] ?? Folder;
  return <C aria-hidden="true" size={size} strokeWidth={1.75} className={className ? `i ${className}` : 'i'} />;
}
