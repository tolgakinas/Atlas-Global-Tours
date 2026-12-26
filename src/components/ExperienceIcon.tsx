import React from 'react';
import { Fish, Leaf, Medal, MountainSnow, Swords } from 'lucide-react';
import type { ExperienceIcon as Name } from '../data/tourCardStories';

const ICONS = { samurai: Swords, sushi: Fish, mountain: MountainSnow, tea: Leaf, sumo: Medal };

export const ExperienceIcon: React.FC<{ name: Name; className?: string }> = ({ name, className }) => {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden="true" />;
};
