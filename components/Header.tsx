

import React from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import Button from './Button';
import { useAppContext } from '../context/AppContext';

const UserIcon: React.FC<{className?: string}> = ({className}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
);

const Header: React.FC = () => {
  const { user, login, truncateAddress, openGetStartedModal } = useAppContext();
  const location = useLocation();
  const isLandingPage = location.pathname === '/';

  if (!isLandingPage) {
    return null;
  }

  return (
    <header className="fixed inset-x-0 top-4 z-40 flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white/70 dark:bg-brand-surface/70 backdrop-blur-lg rounded-xl shadow-lg border border-gray-200 dark:border-white/10 flex items-center justify-between h-16 px-4">
          <NavLink to="/" state={{ fromLogo: true }} className="flex items-center space-x-2">
            <img src="https://i.postimg.cc/RVSP1wh3/Crowd-logo.png" alt="CrowdChain Logo" className="h-7 w-7 sm:h-8 sm:w-8" />
            <span className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white tracking-wider">CrowdChain</span>
          </NavLink>
          <div className="w-full flex justify-end">
            {user ? (
               <div className="flex items-center space-x-2">
                 <Link to={`/profile/${user.walletAddress}`} className="flex items-center space-x-2 text-xs sm:text-sm font-medium bg-brand-surface text-brand-muted px-2 py-1.5 rounded-full hover:text-white transition-colors border border-brand-surface hover:border-brand-muted">
                    {user.avatar ? (
                        <img src={user.avatar} alt="user avatar" className="w-6 h-6 rounded-full object-cover border border-brand-surface"/>
                    ) : (
                        <UserIcon className="w-5 h-5 text-brand-muted" />
                    )}
                    <span className="font-mono hidden sm:inline truncate">{user.username || truncateAddress(user.walletAddress)}</span>
                 </Link>
               </div>
            ) : (
              <div className="flex items-center space-x-4">
                {isLandingPage && <Button variant="primary" onClick={openGetStartedModal}>Get Started</Button>}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;