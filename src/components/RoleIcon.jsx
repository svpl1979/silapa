import React from 'react';
import {
  ShieldCheck, Landmark, Building2, School, ClipboardCheck, User
} from 'lucide-react';

const ROLE_ICON_MAP = {
  super_admin: ShieldCheck,
  district_admin: Landmark,
  central_admin: Landmark,
  network_admin: Building2,
  school_admin: School,
  scorer: ClipboardCheck,
};

/**
 * Maps a system role key to a crisp Lucide icon component.
 */
const RoleIcon = ({ role, className = 'w-4 h-4 shrink-0', strokeWidth = 2 }) => {
  const Icon = ROLE_ICON_MAP[role] || User;
  return <Icon className={className} strokeWidth={strokeWidth} />;
};

export default RoleIcon;
