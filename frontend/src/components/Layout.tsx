import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useState, useEffect, useMemo, useRef } from 'react';
import { Avatar } from './Avatar';
import { publicApi } from '../api/client';
import { ExternalLink, Ticket, Package, User, LogOut } from 'lucide-react';
import { ScrollToTopButton } from './ScrollToTopButton';
import { NotificationBell } from './NotificationBell';
import { LanguageSwitcher } from './LanguageSwitcher';
import { BasicInfoModal } from './modals/BasicInfoModal';
import { TechnicianBankModal } from './modals/TechnicianBankModal';
import { RecoveryPromptModal } from './modals/RecoveryPromptModal';

export function AppHeader() {
  const { t } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navDragging, setNavDragging] = useState(false);
  const { isAuthenticated, logout, user } = useAuth();

  // Role-based navigation links
  const navItems = useMemo<{ path: string; label: string }[]>(() => {
    if (!isAuthenticated || user?.role === 'GUEST') {
      return [
        { path: '/', label: t('nav.home') || 'Trang chủ' },
        { path: '/services', label: t('nav.services') || 'Gói dịch vụ' },
        { path: '/about', label: t('nav.about') || 'Về chúng tôi' },
        { path: '/terms', label: t('nav.terms') || 'Quy định' },
      ];
    } else if (user?.role === 'TECHNICIAN') {
      return [
        { path: '/technician', label: t('nav.techWorkspace') || 'Bàn làm việc' },
        { path: '/technician/schedule', label: t('nav.techSchedule') || 'Lịch trực' },
        { path: '/technician/orders', label: t('nav.techOrders') || 'Đơn phụ trách' },
        { path: '/technician/posts', label: t('nav.techPosts') || 'Góc ảnh' },
      ];
    } else if (user?.role === 'MANAGER') {
      return [
        { path: '/manager', label: t('nav.mgrDashboard') || 'Bảng điều khiển' },
        { path: '/manager/orders', label: t('nav.mgrOrders') || 'Đơn hàng' },
        { path: '/manager/technicians', label: t('nav.mgrTechnicians') || 'Kỹ thuật viên' },
        { path: '/manager/packages', label: t('nav.mgrPackages') || 'Gói dịch vụ' },
        { path: '/manager/settlements', label: t('nav.mgrSettlements') || 'Quyết toán' },
        { path: '/manager/audit-logs', label: t('nav.auditLogs') || 'Nhật ký' },
        { path: '/manager/reviews', label: t('nav.mgrReviews') || 'Đánh giá' },
        { path: '/manager/settings', label: t('nav.mgrSettings') || 'Cài đặt' },
      ];
    } else if (user?.role === 'ADMIN') {
      return [
        { path: '/admin', label: t('nav.adminDashboard') || 'Bảng điều khiển' },
        { path: '/admin/users', label: t('nav.adminUsers') || 'Người dùng' },
        { path: '/admin/recovery-requests', label: 'Cứu trợ TK' },
        { path: '/admin/stats', label: t('nav.adminStats') || 'Thống kê' },
        { path: '/admin/vouchers', label: t('nav.adminVouchers') || 'Mã giảm giá' },
        { path: '/manager/audit-logs', label: t('nav.auditLogs') || 'Nhật ký' },
        { path: '/admin/qr', label: t('nav.adminQR') || 'Mã QR' },
        { path: '/admin/settings', label: t('nav.adminSettings') || 'Cài đặt' },
      ];
    }
    return [];
  }, [isAuthenticated, user?.role, t]);

  const isCustomer = !user?.role || user?.role === 'GUEST';
  const location = useLocation();
  const navScrollRef = useRef<HTMLDivElement>(null);
  const pointerDragRef = useRef<{
    pointerId: number;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  } | null>(null);
  const suppressNavClickRef = useRef(false);

  useEffect(() => {
    navScrollRef.current
      ?.querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }, [location.pathname, navItems]);

  const handleNavPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    pointerDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: event.currentTarget.scrollLeft,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleNavPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = pointerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const distance = event.clientX - drag.startX;
    if (Math.abs(distance) > 4) {
      if (!drag.moved) setNavDragging(true);
      drag.moved = true;
      event.currentTarget.scrollLeft = drag.startScrollLeft - distance;
    }
  };

  const finishNavPointerDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = pointerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setNavDragging(false);
    if (drag.moved) {
      suppressNavClickRef.current = true;
      window.setTimeout(() => {
        suppressNavClickRef.current = false;
      }, 0);
    }
    pointerDragRef.current = null;
  };

  const handleNavWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    const maxScrollLeft = element.scrollWidth - element.clientWidth;
    if (maxScrollLeft <= 0) return;

    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const nextScrollLeft = Math.min(maxScrollLeft, Math.max(0, element.scrollLeft + delta));
    if (nextScrollLeft !== element.scrollLeft) {
      event.preventDefault();
      element.scrollLeft = nextScrollLeft;
    }
  };

  return (
    <header className="border-b border-border bg-white sticky top-0 z-40">
      <div className="container flex items-center justify-between h-16">
        <div className="flex items-center gap-4 lg:gap-8">
          <button
            className="md:hidden p-2 text-text-secondary hover:text-text"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>

          <Link to="/" className="flex items-center gap-2.5">
            <img src="/logo_bo3goc.png" alt="IT Supporter Service" className="w-9 h-9 object-contain" />
            <span className="font-bold text-lg text-[#ff6b35] hidden sm:block tracking-tight">IT Supporter Service</span>
          </Link>
        </div>

        {/* DESKTOP NAV */}
        <nav className="hidden min-w-0 flex-1 justify-center px-4 md:flex">
          <div
            ref={navScrollRef}
            className={`no-scrollbar max-w-full touch-pan-x overflow-x-auto overflow-y-hidden ${
              navDragging ? 'cursor-grabbing select-none' : 'cursor-grab active:cursor-grabbing'
            }`}
            onWheel={handleNavWheel}
            onPointerDown={handleNavPointerDown}
            onPointerMove={handleNavPointerMove}
            onPointerUp={finishNavPointerDrag}
            onPointerCancel={finishNavPointerDrag}
            onClickCapture={(event) => {
              if (!suppressNavClickRef.current) return;
              event.preventDefault();
              event.stopPropagation();
              suppressNavClickRef.current = false;
            }}
          >
            <ul className="flex w-max items-center gap-4 whitespace-nowrap lg:gap-6">
              {navItems.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.path === '/' || item.path === '/admin' || item.path === '/manager' || item.path === '/technician'}
                    className={({ isActive }) =>
                      `text-sm font-medium transition-colors ${
                        isActive ? 'text-primary font-semibold' : 'text-text-secondary hover:text-primary'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        {/* RIGHT ACTIONS */}
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher className="hidden sm:inline-flex" />
          {isAuthenticated ? (
            <div className="flex items-center gap-1.5 sm:gap-3">
              {/* Role badge */}
              {user?.role === 'ADMIN' && (
                <NavLink to="/admin" className="text-[11px] sm:text-xs font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 bg-purple-50 text-purple-700 rounded-lg border border-purple-200 hover:bg-purple-100 whitespace-nowrap">
                  {t('nav.roleAdmin')}
                </NavLink>
              )}
              {user?.role === 'MANAGER' && (
                <NavLink to="/manager" className="text-[11px] sm:text-xs font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 whitespace-nowrap">
                  {t('nav.roleManager')}
                </NavLink>
              )}
              {user?.role === 'TECHNICIAN' && (
                <NavLink to="/technician" className="text-[11px] sm:text-xs font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 bg-amber-50 text-amber-700 rounded-lg border border-amber-200 hover:bg-amber-100 whitespace-nowrap">
                  {t('nav.roleTechnician')}
                </NavLink>
              )}

              {/* Customer specific navigation */}
              {isCustomer && (
                <>
                  <NavLink
                    to="/my-vouchers"
                    className="text-xs font-bold text-orange-600 bg-orange-50 px-2.5 py-1 rounded-lg border border-orange-200 hover:bg-orange-100 hidden sm:flex items-center gap-1.5"
                  >
                    <Ticket className="w-3.5 h-3.5" />
                    <span>{t('nav.myVouchers')}</span>
                  </NavLink>
                  <NavLink
                    to="/orders"
                    className="text-sm font-medium text-text-secondary hover:text-primary hidden sm:block"
                  >
                    {t('nav.orders')}
                  </NavLink>
                </>
              )}

              {/* Interactive notification bell */}
              <NotificationBell />

              {/* Profile link */}
              <NavLink to="/profile" className="flex items-center gap-2 hover:opacity-80 transition shrink-0" title={user?.name}>
                <Avatar name={user?.name || ''} email={user?.email || ''} src={user?.avatar_url} size={32} />
                <span className="hidden xl:block text-xs font-semibold text-slate-700 max-w-[100px] truncate">{user?.name}</span>
              </NavLink>

              {/* Logout button: hidden on mobile (< sm) because the hamburger menu has the logout button */}
              <button
                onClick={() => logout()}
                className="btn btn-ghost text-xs text-slate-500 hover:text-red-600 px-2 hidden sm:inline-flex"
                title={t('nav.logout')}
              >
                {t('nav.logout')}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <NavLink
                to="/login"
                className="text-sm font-medium text-gray-700 hover:text-orange-600 transition-colors"
              >
                {t('nav.login')}
              </NavLink>
              <span className="text-gray-300">/</span>
              <NavLink
                to="/register"
                className="text-sm font-semibold text-gray-800 hover:text-orange-600 transition-colors"
              >
                {t('nav.register')}
              </NavLink>
            </div>
          )}
        </div>
      </div>

      {/* MOBILE MENU */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-border py-4 bg-white shadow-lg animate-in slide-in-from-top-2 duration-200">
          <ul className="flex flex-col gap-1 px-4">
            {navItems.map((item) => (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  end={item.path === '/' || item.path === '/admin' || item.path === '/manager' || item.path === '/technician'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `block px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                      isActive ? 'bg-orange-50 text-primary font-semibold' : 'text-text-secondary hover:bg-gray-50'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
            {isAuthenticated ? (
              <div className="pt-3 mt-2 border-t border-gray-100 space-y-1">
                {isCustomer && (
                  <>
                    <li>
                      <NavLink
                        to="/orders"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-text-secondary hover:text-primary"
                      >
                        <Package className="w-4 h-4" />
                        <span>{t('nav.orders')}</span>
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        to="/my-vouchers"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-orange-600 hover:text-orange-700"
                      >
                        <Ticket className="w-4 h-4" />
                        <span>{t('nav.myVouchersDetail')}</span>
                      </NavLink>
                    </li>
                  </>
                )}
                <li>
                  <NavLink
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-text-secondary hover:text-primary"
                  >
                    <User className="w-4 h-4" />
                    <span>{t('nav.profile')}</span>
                  </NavLink>
                </li>
                <li>
                  <button
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="w-full text-left flex items-center gap-2 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t('nav.logout')}</span>
                  </button>
                </li>
              </div>
            ) : (
              <div className="flex items-center gap-4 px-3 py-3 pt-4 border-t border-border mt-2">
                <NavLink
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-sm font-medium text-gray-700 hover:text-orange-600 transition-colors"
                >
                  {t('nav.login')}
                </NavLink>
                <span className="text-gray-300">/</span>
                <NavLink
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-sm font-semibold text-gray-800 hover:text-orange-600 transition-colors"
                >
                  {t('nav.register')}
                </NavLink>
              </div>
            )}
            <li className="pt-3 mt-2 border-t border-gray-100 px-3 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{t('nav.language')}:</span>
              <LanguageSwitcher />
            </li>
          </ul>
        </div>
      )}
    </header>
  );
}

// Backward compatibility aliases
export const PublicHeader = AppHeader;
export const AuthenticatedHeader = AppHeader;

export function Footer() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const [info, setInfo] = useState<{
    team_name: string;
    team_name_en: string;
    university: string;
    university_en: string;
    workshop_address: string;
    workshop_address_en: string;
    contact_phone: string;
    email: string;
    facebook_page: string;
    distributor_name: string;
    distributor_url: string;
    google_map_embed_url: string;
    google_map_direct_url: string;
    working_hours_display: string;
    working_hours_display_en: string;
    booking_notice: string;
    booking_notice_en: string;
  }>({
    team_name: 'IT Supporter HaUI',
    team_name_en: 'IT Supporter HaUI',
    university: 'Đại học Công nghiệp Hà Nội',
    university_en: 'Hanoi University of Industry',
    workshop_address: 'Phòng 1603, Tòa A1, Cơ sở 1 - Đại học Công nghiệp Hà Nội',
    workshop_address_en: 'Room 1603, Building A1, Campus 1 - Hanoi University of Industry',
    contact_phone: '0337.616.423',
    email: 'it.supporter@fit-haui.edu.vn',
    facebook_page: 'https://www.facebook.com/itsupporter.haui/',
    distributor_name: 'dotlinux26',
    distributor_url: 'https://github.com/dotlinux26',
    google_map_embed_url:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3723.863985044336!2d105.7445984154024!3d21.05372429283389!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31345457e292d5bf%3A0x20ac91903d45e803!2zVHLGsOG7nW5nIMSQ4bqhaSBI4buNYyBDw7RuZyBOZ2hp4buHcCBIw6AgTuG7mWk!5e0!3m2!1svi!2s!4v1700000000000!5m2!1svi!2s',
    google_map_direct_url: 'https://maps.google.com/?q=21.053724,105.744598',
    working_hours_display: '07:00 - 19:00 (Thứ 2 - Thứ 7)',
    working_hours_display_en: '07:00 - 19:00 (Monday - Saturday)',
    booking_notice:
      'Khách hàng đặt lịch trước tối thiểu 4 tiếng, sau đó mang máy tới phòng 1603 Tòa A1 để kỹ thuật viên kiểm tra & bảo dưỡng trực tiếp.',
    booking_notice_en: 'Book at least 4 hours in advance and bring your device to Room 1603, Building A1 for inspection and maintenance.',
  });

  useEffect(() => {
    publicApi
      .info()
      .then(res => {
        if (res.data?.data) {
          const d = res.data.data;
          setInfo(prev => ({
            ...prev,
            ...d,
            team_name: d.team_name || d.teamName || prev.team_name,
            team_name_en: d.team_name_en || d.teamNameEn || d.team_name || prev.team_name_en,
            university: d.university || prev.university,
            university_en: d.university_en || d.universityEn || d.university || prev.university_en,
            workshop_address: d.workshop_address || d.workshopAddress || prev.workshop_address,
            workshop_address_en: d.workshop_address_en || d.workshopAddressEn || d.workshop_address || prev.workshop_address_en,
            contact_phone: d.contact_phone || d.contactPhone || prev.contact_phone,
            email: d.email || d.contactEmail || prev.email,
            facebook_page: d.facebook_page || d.facebookPage || prev.facebook_page,
            distributor_name: d.distributor_name || d.distributorName || prev.distributor_name,
            distributor_url: d.distributor_url || d.distributorUrl || prev.distributor_url,
            google_map_embed_url: d.google_map_embed_url || d.googleMapEmbedUrl || prev.google_map_embed_url,
            google_map_direct_url: d.google_map_direct_url || d.googleMapDirectUrl || prev.google_map_direct_url,
            working_hours_display: d.working_hours_display || d.workingHoursDisplay || prev.working_hours_display,
            working_hours_display_en: d.working_hours_display_en || d.workingHoursDisplayEn || d.working_hours_display || prev.working_hours_display_en,
            booking_notice: d.booking_notice || d.bookingNotice || prev.booking_notice,
            booking_notice_en: d.booking_notice_en || d.bookingNoticeEn || d.booking_notice || prev.booking_notice_en,
          }));
        }
      })
      .catch(() => {});
  }, []);

  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-400 mt-auto text-xs">
      {/* KHỐI NỘI DUNG 4 CỘT */}
      <div className="container mx-auto px-4 pt-8 pb-4 md:pt-10 md:pb-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10 items-start">
          {/* CỘT 1: VỀ CHÚNG TÔI */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <img 
                src="/logo_bo3goc.png" 
                alt="IT Supporter" 
                className="w-8 h-8 object-contain rounded-[2px]" 
              />
              <div>
                <span className="font-bold text-sm text-slate-100 block tracking-tight">{isEn ? info.team_name_en || info.team_name : info.team_name}</span>
                <span className="text-[11px] text-slate-500 block">{info.university}</span>
              </div>
            </div>
            <p className="text-slate-400 leading-relaxed text-[12px]">
              {t('home.footer.description')}
            </p>
            <div className="pt-1">
              <a
                href={info.facebook_page}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                <span>{t('home.footer.officialFanpage')}</span>
                <ExternalLink className="w-3 h-3 text-slate-500" />
              </a>
            </div>
          </div>

          {/* CỘT 2: ĐIỀU HƯỚNG & DỊCH VỤ */}
          <div>
            <h4 className="font-semibold text-slate-200 text-xs uppercase tracking-wider mb-3">
              {t('home.footer.servicesAndLinks')}
            </h4>
            <ul className="space-y-2.5 text-[12px]">
              <li>
                <Link to="/services" className="text-slate-400 hover:text-slate-200 transition-colors">
                  {t('home.footer.pcMaintenancePackages')}
                </Link>
              </li>
              <li>
                <Link to="/#booking-calendar" className="text-slate-400 hover:text-slate-200 transition-colors">
                  {t('home.footer.onlineBooking')}
                </Link>
              </li>
              <li>
                <Link to="/orders" className="text-slate-400 hover:text-slate-200 transition-colors">
                  {t('home.footer.orderTracking')}
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-slate-400 hover:text-slate-200 transition-colors">
                  {t('home.footer.termsQuality')}
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="text-slate-400 hover:text-slate-200 transition-colors">
                  {t('nav.privacy')}
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-slate-400 hover:text-slate-200 transition-colors">
                  {t('home.footer.aboutTeam')}
                </Link>
              </li>
            </ul>
          </div>

          {/* CỘT 3: THÔNG TIN TIẾP NHẬN */}
          <div>
            <h4 className="font-semibold text-slate-200 text-xs uppercase tracking-wider mb-3">
              {t('home.footer.intakeAndContact')}
            </h4>
            <div className="space-y-2.5 text-[12px] text-slate-400">
              <div>
                <span className="text-slate-500 block text-[11px]">{t('home.footer.workshopAddress')}</span>
                <span className="text-slate-200 font-medium">{isEn ? info.workshop_address_en || info.workshop_address : info.workshop_address}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">{t('home.footer.hotline')}</span>
                <a href={`tel:${info.contact_phone.replace(/\./g, '')}`} className="text-slate-200 hover:text-orange-400 transition-colors font-medium">
                  {info.contact_phone}
                </a>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">{t('home.footer.emailSupport')}</span>
                <a href={`mailto:${info.email}`} className="text-slate-300 hover:text-white transition-colors">
                  {info.email}
                </a>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">{t('home.footer.workingHours')}</span>
                <span className="text-slate-300">{isEn ? info.working_hours_display_en || info.working_hours_display : info.working_hours_display}</span>
              </div>
            </div>
          </div>

          {/* CỘT 4: BẢN ĐỒ GOOGLE MAPS (RADIUS 2PX) */}
          <div>
            <h4 className="font-semibold text-slate-200 text-xs uppercase tracking-wider mb-3">
              {t('home.footer.workshopLocation')}
            </h4>
            <div className="rounded-[2px] overflow-hidden border border-slate-800 bg-slate-900">
              <iframe
                title={isEn ? "IT Supporter HaUI workshop map" : "Bản đồ phòng tiếp nhận máy IT Supporter HaUI"}
                src={info.google_map_embed_url}
                width="100%"
                height="130"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full filter contrast-[0.95] opacity-90 hover:opacity-100 transition-opacity"
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px]">
              <span className="text-slate-500">{isEn ? 'Bldg A1, Hanoi Univ of Industry' : 'Tòa A1, ĐH Công nghiệp HN'}</span>
              <a
                href={info.google_map_direct_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
              >
                <span>{t('home.footer.mapsDirection')}</span>
                <ExternalLink className="w-2.5 h-2.5 text-slate-500" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* THANH BẢN QUYỀN - KHÔNG DÙNG VIỀN NGĂN CÁCH (HR) */}
      <div className="bg-slate-950">
        <div className="container mx-auto px-4 pt-2 pb-8 md:pb-10 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-slate-500">
          <div>
            <p>© 2026 {isEn ? info.team_name_en || info.team_name : info.team_name} · {isEn ? info.university_en || info.university : info.university}. {t('home.footer.allRightsReserved')}</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-end">
            <LanguageSwitcher theme="dark" />
            <span>·</span>
            <span>
              {t('home.footer.developedBy')}{' '}
              <a href={info.facebook_page} target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-slate-200 transition-colors">
                {isEn ? info.team_name_en || info.team_name : info.team_name}
              </a>
            </span>
            <span>·</span>
            <span>
              {t('home.footer.distributor')}{' '}
              <a href={info.distributor_url} target="_blank" rel="noopener noreferrer" className="text-orange-400 hover:text-orange-300 font-medium transition-colors">
                {info.distributor_name}
              </a>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function MainLayout({ children }: { children?: React.ReactNode }) {
  const { loading, isAuthenticated, user, refreshUser } = useAuth();
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user && !user.is_recovery_enabled) {
      const dismissed = sessionStorage.getItem(`recovery_prompt_dismissed_${user.id}`);
      if (!dismissed) {
        setShowRecoveryModal(true);
      }
    }
  }, [isAuthenticated, user?.id, user?.is_recovery_enabled]);

  const handleCloseRecoveryModal = () => {
    setShowRecoveryModal(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main className="flex-1 w-full">
        {children || <Outlet />}
      </main>
      <Footer />
      <ScrollToTopButton />
      <BasicInfoModal />
      <TechnicianBankModal />
      <RecoveryPromptModal
        isOpen={showRecoveryModal}
        onClose={handleCloseRecoveryModal}
        onSuccess={() => {
          refreshUser();
          setShowRecoveryModal(false);
        }}
      />
    </div>
  );
}