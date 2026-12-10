import React, { useState, useRef, useEffect } from 'react';
import Icon from '../AppIcon';
import Image from '../AppImage';
import useAuthStore from '../../store/useAuthStore';
import { useNavigate } from 'react-router-dom';

const UserProfileDropdown = () => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  // Get user initials (First + Last or just First)
  const getInitials = (firstName, lastName) => {
    if (firstName && lastName) {
      return (firstName[0] + lastName[0]).toUpperCase();
    }
    if (firstName) return firstName.substring(0, 2).toUpperCase();
    return 'U';
  };

  const getFullName = (user) => {
    if (user?.firstName && user?.lastName) return `${user.firstName} ${user.lastName}`;
    if (user?.firstName) return user.firstName;
    if (user?.lastName) return user.lastName;
    return user?.email || 'User';
  };

  const getRoleName = (user) => {
    if (user?.roles?.length > 0) return user.roles[0].name || 'User';
    return 'User';
  };

  const userProfile = {
    name: getFullName(user),
    email: user?.email || '',
    role: getRoleName(user),
    avatar: user?.avatar, // Removed the hardcoded placeholder to trigger fallback
    initials: getInitials(user?.firstName, user?.lastName)
  };

  // Helper to render Avatar or Fallback Initials
  const renderAvatar = (sizeClass = "w-8 h-8", textClass = "text-[10px]") => {
    if (userProfile?.avatar && userProfile.avatar !== '/assets/images/avatar-placeholder.jpg') {
      return (
        <div className={`${sizeClass} rounded-full bg-muted flex items-center justify-center overflow-hidden border border-border`}>
          <Image
            src={userProfile?.avatar}
            alt={userProfile?.name}
            className="w-full h-full object-cover"
          />
        </div>
      );
    }
    // Fallback UI
    return (
      <div className={`${sizeClass} rounded-full bg-primary flex items-center justify-center border border-primary shadow-sm`}>
        <span className={`${textClass} font-semibold text-white tracking-tighter`}>
          {userProfile?.initials}
        </span>
      </div>
    );
  };

  const menuItems = [
    { label: 'My Profile', icon: 'User', action: () => handleNavigation('/profile'), description: 'View and manage your profile details' },
    { label: 'Notifications', icon: 'Bell', action: () => handleNavigation('/notifications'), description: 'Configure notification preferences' },
    { label: 'Company policies', icon: 'ShieldCheck', action: () => handleNavigation('/employee/documents'), description: 'Privacy policy and other company policies' },
    { label: 'Sign Out', icon: 'LogOut', action: handleSignOut, description: 'Sign out of your account', variant: 'destructive' }
  ];

  function handleNavigation(path) {
    setIsOpen(false);
    window.location.href = path;
  }

  function handleSignOut() {
    setIsOpen(false);
    logout();
    navigate('/login');
  }

  const toggleDropdown = () => setIsOpen(!isOpen);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef?.current && !dropdownRef?.current?.contains(event?.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={toggleDropdown}
        className="flex items-center gap-1 h-8 px-1 rounded-md hover:bg-muted/50 transition-colors focus:outline-none"
        title={userProfile?.name}
        aria-label="Account menu"
      >
        <div className="relative">
          {renderAvatar('w-7 h-7', 'text-[10px]')}
          <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-500 border border-white rounded-full" />
        </div>
        <Icon
          name="ChevronDown"
          size={12}
          className={`hidden sm:block text-muted-foreground transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-1.5 w-64 bg-card border border-border rounded-lg shadow-sm z-50 overflow-hidden">
          <button
            onClick={() => handleNavigation('/profile')}
            className="w-full text-left px-3 py-2.5 bg-muted/40 border-b border-border hover:bg-muted/60 transition-colors flex items-center gap-2.5 outline-none"
          >
            {renderAvatar('w-9 h-9', 'text-xs')}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-foreground truncate">{userProfile?.name}</p>
              <p className="text-[10px] text-muted-foreground truncate">{userProfile?.email}</p>
            </div>
            <Icon name="ChevronRight" size={13} className="text-muted-foreground shrink-0" />
          </button>

          <div className="py-1">
            {menuItems?.map((item, index) => (
              <button
                key={index}
                onClick={item?.action}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-muted/60 transition-colors ${item?.variant === 'destructive' ? 'text-red-600' : 'text-foreground'}`}
              >
                <Icon
                  name={item?.icon}
                  size={14}
                  className={item?.variant === 'destructive' ? 'text-red-500' : 'text-muted-foreground'}
                />
                <span className="text-xs font-medium">{item?.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default UserProfileDropdown;