import React from 'react';
import * as Icons from '../../icons';
import type { LucideIcon } from '../../icons';
import type { ItemLook, UiTint } from '../../types/workspace';

/** Icons people can choose for a button. Saved by name, so a name must never change. */
export const ICON_CHOICES = {
  Paintbrush: Icons.Paintbrush,
  Pencil: Icons.Pencil,
  PencilLine: Icons.PencilLine,
  PenTool: Icons.PenTool,
  Feather: Icons.Feather,
  Eraser: Icons.Eraser,
  Pipette: Icons.Pipette,
  PaintBucket: Icons.PaintBucket,
  PaintRoller: Icons.PaintRoller,
  Palette: Icons.Palette,
  SwatchBook: Icons.SwatchBook,
  Stamp: Icons.Stamp,
  Droplet: Icons.Droplet,
  Droplets: Icons.Droplets,
  Waves: Icons.Waves,
  Blend: Icons.Blend,
  Contrast: Icons.Contrast,
  Sun: Icons.Sun,
  Moon: Icons.Moon,
  Sparkles: Icons.Sparkles,
  Star: Icons.Star,
  Zap: Icons.Zap,
  Smile: Icons.Smile,
  User: Icons.User,
  PersonStanding: Icons.PersonStanding,
  Eye: Icons.Eye,
  Hand: Icons.Hand,
  Lightbulb: Icons.Lightbulb,
  Bookmark: Icons.Bookmark,
  Tag: Icons.Tag,
  Pin: Icons.Pin,
  Magnet: Icons.Magnet,
  Wrench: Icons.Wrench,
  Settings: Icons.Settings,
  Sliders: Icons.Sliders,
  SlidersHorizontal: Icons.SlidersHorizontal,
  Move: Icons.Move,
  Scaling: Icons.Scaling,
  Maximize: Icons.Maximize,
  Expand: Icons.Expand,
  Crop: Icons.Crop,
  Scissors: Icons.Scissors,
  Lasso: Icons.Lasso,
  BoxSelect: Icons.BoxSelect,
  Wand2: Icons.Wand2,
  MousePointer2: Icons.MousePointer2,
  Crosshair: Icons.Crosshair,
  Focus: Icons.Focus,
  Compass: Icons.Compass,
  Ruler: Icons.Ruler,
  Spline: Icons.Spline,
  Shapes: Icons.Shapes,
  Circle: Icons.Circle,
  Square: Icons.Square,
  Diamond: Icons.Diamond,
  Hash: Icons.Hash,
  Grid3x3: Icons.Grid3x3,
  Frame: Icons.Frame,
  Type: Icons.Type,
  Box: Icons.Box,
  Boxes: Icons.Boxes,
  Layers: Icons.Layers,
  Image: Icons.Image,
  Images: Icons.Images,
  Film: Icons.Film,
  Camera: Icons.Camera,
  Folder: Icons.Folder,
  FileText: Icons.FileText,
  BookOpen: Icons.BookOpen,
  Save: Icons.Save,
  Download: Icons.Download,
  Upload: Icons.Upload,
  Copy: Icons.Copy,
  Clipboard: Icons.Clipboard,
  Trash2: Icons.Trash2,
  Undo2: Icons.Undo2,
  Redo2: Icons.Redo2,
  RotateCcw: Icons.RotateCcw,
  RotateCw: Icons.RotateCw,
  RefreshCw: Icons.RefreshCw,
  Repeat: Icons.Repeat,
  FlipHorizontal: Icons.FlipHorizontal,
  FlipVertical: Icons.FlipVertical,
  ArrowLeftRight: Icons.ArrowLeftRight,
  Plus: Icons.Plus,
  Minus: Icons.Minus,
  Check: Icons.Check,
  Search: Icons.Search,
  ZoomIn: Icons.ZoomIn,
  ZoomOut: Icons.ZoomOut,
  Clock: Icons.Clock,
  History: Icons.History,
  Info: Icons.Info,
  Lock: Icons.Lock,
  Play: Icons.Play,
  Music: Icons.Music,
  LayoutGrid: Icons.LayoutGrid,
  List: Icons.List,
  Menu: Icons.Menu,
} satisfies Record<string, LucideIcon>;

export function getTintColor(tint: UiTint | undefined): string | undefined {
  return tint && `var(--ui-tint-${tint})`;
}

/** The icon the user chose for a button, or `fallback` when there is none. */
export function renderLookIcon(
  look: ItemLook | undefined,
  fallback: React.ReactNode,
  className = 'w-3.5 h-3.5 shrink-0'
): React.ReactNode {
  const Icon =
    look?.icon && Object.prototype.hasOwnProperty.call(ICON_CHOICES, look.icon)
      ? ICON_CHOICES[look.icon as keyof typeof ICON_CHOICES]
      : null;
  const icon = Icon ? <Icon className={className} /> : fallback;
  if (!look?.tint) return icon;
  return (
    <span className="inline-flex items-center justify-center shrink-0" style={{ color: getTintColor(look.tint) }}>
      {icon}
    </span>
  );
}
