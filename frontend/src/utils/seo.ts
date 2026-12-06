export const SEO_ORIGIN = 'https://itsupporter.io.vn';
export const SEO_SITE_NAME = 'IT Supporter HaUI';
export const DEFAULT_SEO_IMAGE = `${SEO_ORIGIN}/logo_bo3goc.png`;

export interface SEOProps {
  title?: string;
  description?: string;
  keywords?: string;
  canonical?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogImageAlt?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  ogType?: string;
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export interface ResolvedSEO {
  title: string;
  description: string;
  keywords: string;
  canonical: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogImageAlt: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  ogType: string;
  locale: 'vi_VN' | 'en_US';
  language: 'vi' | 'en';
  noIndex: boolean;
  twitterCard: 'summary' | 'summary_large_image';
  jsonLd?: SEOProps['jsonLd'];
}

export function cleanSeoText(input: unknown, maxLength?: number): string {
  if (typeof input !== 'string') return '';
  const text = input
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/gi, (entity) => ({
      '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ', '&#39;': "'",
    })[entity.toLowerCase()] || entity)
    .replace(/<[^>]*>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*{1,3}|`{1,3}|~~)([\s\S]*?)\1/g, '$2')
    .replace(/(^|[\s(])(_{1,3})([\s\S]*?)\2(?=$|[\s).,!?:;])/g, '$1$3')
    .replace(/(^|\s)[#>*`~]+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (!maxLength || text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function normalizeSeoPath(pathname: string): string {
  const path = pathname.split(/[?#]/, 1)[0];
  if (!path) return '/';
  return (path.startsWith('/') ? path : `/${path}`).replace(/\/+$/, '') || '/';
}

export function getCanonicalUrl(pathname: string, requestedCanonical?: string): string {
  let path = normalizeSeoPath(pathname);
  if (requestedCanonical) {
    try {
      const requested = new URL(requestedCanonical, `${SEO_ORIGIN}/`);
      if (['http:', 'https:'].includes(requested.protocol) && requested.host === new URL(SEO_ORIGIN).host && !requested.username && !requested.password) {
        path = normalizeSeoPath(requested.pathname);
      }
    } catch { /* Fall back to the current route. */ }
  }
  return `${SEO_ORIGIN}${path === '/' ? '/' : path}`;
}

export function getSeoImageUrl(image?: string): string {
  if (!image?.trim()) return DEFAULT_SEO_IMAGE;
  try {
    const url = new URL(image.trim(), `${SEO_ORIGIN}/`);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* Use the local brand image when the supplied URL is invalid. */ }
  return DEFAULT_SEO_IMAGE;
}

type RouteCopy = readonly [viTitle: string, enTitle: string, viDescription: string, enDescription: string];

const PUBLIC_ROUTES: Record<string, RouteCopy> = {
  '/': ['Vệ sinh và bảo dưỡng PC, laptop tại HaUI', 'PC and laptop maintenance at HaUI', 'Đặt lịch vệ sinh, bảo dưỡng PC và laptop với IT Supporter HaUI; tiếp nhận trực tiếp tại phòng làm việc của đội.', 'Book PC and laptop cleaning and maintenance with IT Supporter HaUI at the team’s workshop.'],
  '/services': ['Gói dịch vụ PC và laptop', 'PC and laptop services', 'Xem các gói vệ sinh, bảo dưỡng và nâng cấp PC, laptop cùng thông tin dịch vụ của IT Supporter HaUI.', 'Explore PC and laptop cleaning, maintenance and upgrade services from IT Supporter HaUI.'],
  '/about': ['Về đội IT Supporter HaUI', 'About IT Supporter HaUI', 'Tìm hiểu đội IT Supporter HaUI và hoạt động hỗ trợ, vệ sinh, bảo dưỡng máy tính tại Đại học Công nghiệp Hà Nội.', 'Meet IT Supporter HaUI and learn about the team’s computer support and maintenance services at Hanoi University of Industry.'],
  '/terms': ['Điều khoản dịch vụ', 'Terms of service', 'Đọc điều khoản sử dụng tài khoản, đặt lịch, tiếp nhận thiết bị và các cam kết dịch vụ của IT Supporter HaUI.', 'Read the account, booking, device handover and service terms for IT Supporter HaUI.'],
  '/privacy': ['Quyền riêng tư và bảo mật', 'Privacy and security', 'Tìm hiểu cách IT Supporter HaUI sử dụng dữ liệu tài khoản, đặt lịch, cứu trợ và các lựa chọn về quyền riêng tư của bạn.', 'Learn how IT Supporter HaUI uses account, booking and recovery information and how to exercise your privacy choices.'],
  '/minqr': ['minqr QR Playground', 'minqr QR Playground', 'Tạo và thử nghiệm mã QR trong minqr QR Playground của IT Supporter HaUI.', 'Create and explore QR codes in the IT Supporter HaUI minqr QR Playground.'],
};

const PRIVATE_TITLES: Record<string, readonly [string, string]> = {
  '/public-orders': ['Tra cứu đơn hàng', 'Order lookup'],
  '/login': ['Đăng nhập', 'Sign in'],
  '/register': ['Đăng ký tài khoản', 'Create an account'],
  '/forgot-password': ['Khôi phục mật khẩu', 'Reset your password'],
  '/account-recovery': ['Cứu trợ tài khoản', 'Account recovery'],
  '/booking': ['Đặt lịch dịch vụ', 'Book a service'],
  '/booking/invite': ['Xác nhận lịch hẹn', 'Confirm an appointment'],
  '/orders': ['Đơn hàng của bạn', 'Your orders'],
  '/my-vouchers': ['Voucher của bạn', 'Your vouchers'],
  '/profile': ['Hồ sơ tài khoản', 'Account profile'],
  '/technician': ['Bàn làm việc kỹ thuật viên', 'Technician workspace'],
  '/technician/schedule': ['Lịch trực kỹ thuật viên', 'Technician schedule'],
  '/technician/orders': ['Đơn hàng phụ trách', 'Assigned orders'],
  '/technician/posts': ['Góc ảnh kỹ thuật viên', 'Technician posts'],
  '/technician/invite': ['Mời đặt lịch', 'Booking invitation'],
  '/manager': ['Bảng điều khiển quản lý', 'Manager dashboard'],
  '/manager/orders': ['Quản lý đơn hàng', 'Manage orders'],
  '/manager/technicians': ['Quản lý kỹ thuật viên', 'Manage technicians'],
  '/manager/packages': ['Quản lý gói dịch vụ', 'Manage service packages'],
  '/manager/settlements': ['Đối soát và quyết toán', 'Settlements'],
  '/manager/reviews': ['Quản lý đánh giá', 'Manage reviews'],
  '/manager/settings': ['Cài đặt vận hành', 'Operations settings'],
  '/manager/audit-logs': ['Nhật ký hoạt động', 'Audit logs'],
  '/admin': ['Bảng điều khiển quản trị', 'Admin dashboard'],
  '/admin/users': ['Quản lý người dùng', 'Manage users'],
  '/admin/recovery-requests': ['Yêu cầu cứu trợ tài khoản', 'Account recovery requests'],
  '/admin/stats': ['Thống kê hệ thống', 'System statistics'],
  '/admin/settings': ['Cài đặt hệ thống', 'System settings'],
  '/admin/vouchers': ['Quản lý voucher', 'Manage vouchers'],
  '/admin/qr': ['Quản lý mã QR thanh toán', 'Payment QR settings'],
  '/admin/audit-logs': ['Nhật ký quản trị', 'Admin audit logs'],
};

export function getRouteSEO(pathname: string, isEn: boolean): { title: string; description: string; noIndex: boolean } {
  const path = normalizeSeoPath(pathname);
  const publicCopy = PUBLIC_ROUTES[path];
  if (publicCopy) return { title: `${publicCopy[isEn ? 1 : 0]} | ${SEO_SITE_NAME}`, description: publicCopy[isEn ? 3 : 2], noIndex: false };
  if (/^\/services\/[^/]+$/.test(path)) return {
    title: `${isEn ? 'Service details' : 'Chi tiết gói dịch vụ'} | ${SEO_SITE_NAME}`,
    description: isEn ? 'View service details and booking information from IT Supporter HaUI.' : 'Xem thông tin gói dịch vụ và đặt lịch tiếp nhận với IT Supporter HaUI.',
    noIndex: false,
  };
  if (/^\/ktv\/[^/]+$/.test(path)) return {
    title: `${isEn ? 'Technician profile' : 'Hồ sơ kỹ thuật viên'} | ${SEO_SITE_NAME}`,
    description: isEn ? 'Learn about an IT Supporter HaUI technician and their public service profile.' : 'Tìm hiểu kỹ thuật viên IT Supporter HaUI và thông tin hồ sơ dịch vụ công khai.',
    noIndex: false,
  };
  const privateTitle = PRIVATE_TITLES[path]
    || (/^\/(?:technician\/)?orders\/[^/]+\/chat$/.test(path) ? ['Trao đổi về đơn hàng', 'Order conversation'] : undefined)
    || (/^\/(?:technician\/)?orders\/[^/]+$/.test(path) ? ['Chi tiết đơn hàng', 'Order details'] : undefined);
  return {
    title: `${privateTitle ? privateTitle[isEn ? 1 : 0] : (isEn ? 'Page not found' : 'Không tìm thấy trang')} | ${SEO_SITE_NAME}`,
    description: privateTitle
      ? (isEn ? 'Account access and service management on IT Supporter HaUI.' : 'Truy cập tài khoản và quản lý dịch vụ trên hệ thống IT Supporter HaUI.')
      : (isEn ? 'This page could not be found. Return to IT Supporter HaUI to continue.' : 'Không tìm thấy trang được yêu cầu. Trở về IT Supporter HaUI để tiếp tục.'),
    noIndex: true,
  };
}

export function resolveSEO(pathname: string, isEn: boolean, props: SEOProps = {}): ResolvedSEO {
  const route = getRouteSEO(pathname, isEn);
  const title = cleanSeoText(props.title) || route.title;
  const description = cleanSeoText(props.description) || route.description;
  const image = getSeoImageUrl(props.ogImage);
  const isLogo = image === DEFAULT_SEO_IMAGE;
  const dimension = (value: number | undefined) => value && Number.isFinite(value) && value > 0 ? Math.round(value) : undefined;
  const noIndex = route.noIndex || props.noIndex === true;
  return {
    title, description,
    keywords: cleanSeoText(props.keywords),
    canonical: getCanonicalUrl(pathname, props.canonical),
    ogTitle: cleanSeoText(props.ogTitle) || title,
    ogDescription: cleanSeoText(props.ogDescription) || description,
    ogImage: image,
    ogImageAlt: cleanSeoText(props.ogImageAlt) || (isLogo ? SEO_SITE_NAME : title),
    ogImageWidth: isLogo ? 1667 : dimension(props.ogImageWidth),
    ogImageHeight: isLogo ? 1668 : dimension(props.ogImageHeight),
    ogType: cleanSeoText(props.ogType) || 'website',
    locale: isEn ? 'en_US' : 'vi_VN',
    language: isEn ? 'en' : 'vi',
    noIndex,
    twitterCard: isLogo ? 'summary' : 'summary_large_image',
    jsonLd: noIndex ? undefined : props.jsonLd,
  };
}
