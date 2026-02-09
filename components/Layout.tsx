import React from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const loc = useLocation();
  const isEditor = loc.pathname.startsWith('/studio');
  return (
    <div className="min-h-screen bg-[#0a0f1e]">
      <Sidebar />
      <main className={`ml-64 ${isEditor ? 'p-4' : 'p-6'}`}>
        <div className={`${isEditor ? 'max-w-none' : 'max-w-7xl'} mx-auto`}>
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
