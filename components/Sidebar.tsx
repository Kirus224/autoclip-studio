import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  CheckSquare,
  Film,
  HardDrive,
  LayoutDashboard,
  Radio,
  Settings,
  Share2,
  Wand2,
} from 'lucide-react';

const NavItem = ({ to, icon: Icon, label }: { to: string; icon: any; label: string }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      `group flex items-center gap-3 px-3 py-2.5 text-[13px] font-medium rounded-lg mx-3 transition-all duration-150 ${
        isActive
          ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25'
          : 'text-slate-400 hover:bg-slate-800 hover:text-white'
      }`
    }
  >
    <Icon className="h-[18px] w-[18px]" />
    <span className="truncate">{label}</span>
  </NavLink>
);

const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <div className="px-6 pt-5 pb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
    {children}
  </div>
);

const Sidebar: React.FC = () => {
  return (
    <aside className="w-64 bg-[#0f1729] border-r border-slate-800/60 flex flex-col h-screen fixed left-0 top-0 z-50">
      {/* Logo */}
      <div className="h-16 flex items-center px-6 border-b border-slate-800/60">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
            <span className="text-white font-extrabold text-lg">A</span>
          </div>
          <div>
            <span className="font-bold text-[15px] text-white tracking-tight block leading-none">AutoClip</span>
            <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">Studio</span>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto">
        <SectionLabel>Principal</SectionLabel>
        <div className="space-y-0.5">
          <NavItem to="/" icon={LayoutDashboard} label="Dashboard" />
          <NavItem to="/clips" icon={Film} label="Meus Vídeos" />
          <NavItem to="/sources" icon={Radio} label="Automações" />
          <NavItem to="/studio" icon={Wand2} label="Postagem" />
        </div>

        <SectionLabel>Pipeline</SectionLabel>
        <div className="space-y-0.5">
          <NavItem to="/ingests" icon={HardDrive} label="Ingests" />
          <NavItem to="/review" icon={CheckSquare} label="Revisão" />
          <NavItem to="/publishing" icon={Share2} label="Publicação" />
        </div>

        <SectionLabel>Conta</SectionLabel>
        <div className="space-y-0.5">
          <NavItem to="/settings" icon={Settings} label="Configurações" />
        </div>
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-slate-800/60">
        <div className="flex items-center gap-3 px-2">
          <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0">
            U
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-white truncate">Usuário</div>
            <div className="text-[11px] text-slate-500">Pro Plan</div>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
