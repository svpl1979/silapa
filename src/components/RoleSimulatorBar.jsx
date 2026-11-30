import React from 'react';
import { useAuth, ROLES, ROLE_META } from '../context/AuthContext';
import { Eye, EyeOff } from 'lucide-react';
import RoleIcon from './RoleIcon';

/**
 * RoleSimulatorBar — Super Admin only
 * Appears as a floating orange pill bar at the bottom of the screen.
 * Allows Super Admin to preview any role's UX in real-time.
 */
const RoleSimulatorBar = () => {
  const { user, effectiveRole, isSimulating, simulatedRole, switchSimulatedRole, stopSimulating } = useAuth();

  // Only visible to Super Admin
  if (user?.role !== ROLES.SUPER_ADMIN) return null;

  const roles = [
    ROLES.SCORER,
    ROLES.SCHOOL_ADMIN,
    ROLES.NETWORK_ADMIN,
    ROLES.DISTRICT_ADMIN,
    ROLES.SUPER_ADMIN,
  ];

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-1/2 -translate-x-1/2 max-w-[calc(100vw-1rem)] z-[200] pointer-events-none no-print">
      <div
        className={`flex items-center gap-2 px-3 py-2 rounded-2xl shadow-2xl border pointer-events-auto transition-all duration-300 overflow-x-auto max-w-full
          ${isSimulating
            ? 'bg-amber-50 border-amber-300 shadow-amber-200/60'
            : 'bg-white/90 border-slate-200 backdrop-blur-md'
          }`}
      >
        {/* Label */}
        <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200">
          <Eye className={`w-3.5 h-3.5 ${isSimulating ? 'text-amber-600' : 'text-slate-400'}`} />
          <span className={`text-[11px] font-bold whitespace-nowrap ${isSimulating ? 'text-amber-700' : 'text-slate-500'}`}>
            {isSimulating ? `จำลองบทบาท: ${ROLE_META[simulatedRole]?.label}` : 'Role Simulator'}
          </span>
        </div>

        {/* Role Switcher Buttons */}
        <div className="flex items-center gap-1">
          {roles.map((role) => {
            const meta = ROLE_META[role];
            const isActive = effectiveRole === role;
            return (
              <button
                key={role}
                onClick={() => role === ROLES.SUPER_ADMIN ? stopSimulating() : switchSimulatedRole(role)}
                title={meta.description}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all whitespace-nowrap
                  ${isActive
                    ? `${meta.colorBadge} text-white shadow-sm`
                    : `${meta.colorBg} ${meta.colorText} ${meta.colorBorder} border hover:shadow-sm`
                  }`}
              >
                <RoleIcon role={role} className="w-3.5 h-3.5 shrink-0" />
                <span>{meta.labelShort}</span>
              </button>
            );
          })}
        </div>

        {/* Stop Simulating button */}
        {isSimulating && (
          <button
            onClick={stopSimulating}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-[11px] font-bold hover:bg-red-100 transition-colors ml-1"
          >
            <EyeOff className="w-3 h-3" />
            <span>ยกเลิก</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default RoleSimulatorBar;
