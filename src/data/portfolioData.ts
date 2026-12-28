export const OWNER = {
  brand: "tej's portfolio",
  fullName: 'E Vishnu Teja Goud',
  formalName: 'Ediga Vishnu Teja Goud',
  role: 'Frontend Web Developer • 3D Web Creator • Problem Solver',
  email: 'tejvg24@gmail.com',
  // Target mailbox requested for real-time contact form delivery
  contactDeliveryEmail: 'tejvg34@gmail.com',
  phone: '7619397346',
  phones: ['7619397346'],
  address: 'Ghattu, Telangana 509129, India',
  shortLocation: 'Ghattu • 509129',
  // Verified via Google Maps Geocoding API for "Ghattu, Telangana, India"
  coordinates: {
    lat: 16.1188649,
    lng: 77.5721196,
  },
  googleMapsUrl:
    'https://www.google.com/maps/search/?api=1&query=16.1188649,77.5721196',
  socials: {
    github: 'https://github.com/vishnustill123456789-dotcom',
    youtube: 'https://youtube.com/@tej_x24?si=ZS3j0vpbSIZF0xWb',
    instagram: 'https://www.instagram.com/tej_24x?lqvp=d2xicTI0b2NjbzBj',
    linkedin:
      'https://www.linkedin.com/in/vishnu-teja-332b913b0?utm_source=share_via&utm_content=profile&utm_medium=member_android',
  },
};

export interface ProjectItem {
  id: string;
  title: string;
  category: 'weather' | 'webdesign' | 'problem' | 'frontend' | 'business';
  categoryLabel: string;
  summary: string;
  details: string;
  image: string;
  tags: string[];
  highlights: string[];
  interactiveWeather?: boolean;
  liveUrl?: string;
}

export const PROJECTS: ProjectItem[] = [
  {
    id: 'weather-checking-app',
    title: 'Weather Checking App',
    category: 'weather',
    categoryLabel: 'Live App',
    summary:
      'Real-time weather checking application displaying live temperature, humidity, wind speed, and 5-day forecast for Ghattu 509129 and cities worldwide.',
    details:
      'Engineered with instant location lookup, clean glassmorphic weather cards, real-time API caching for heavy concurrent usage, and resilient error states. Launch the full standalone app directly via the link below.',
    image: `${import.meta.env.BASE_URL}images/weather-app.jpg`,
    tags: ['Live Weather API', 'Glass UI', 'Real-Time', 'Responsive'],
    highlights: [
      'Full standalone app live on GitHub Pages — click "Launch Live App" below.',
      'Instant live weather lookup right inside this portfolio too.',
      'Auto-defaults to Ghattu, Telangana 509129 with global city search.',
      'Shows temperature, feels-like, humidity, wind speed, and forecast.',
    ],
    interactiveWeather: true,
    liveUrl: 'https://vishnustill123456789-dotcom.github.io/tejs-weather-app/',
  },
  {
    id: 'realtime-webdesigns',
    title: 'Realtime Webdesigns',
    category: 'webdesign',
    categoryLabel: 'Interactive UI',
    summary:
      'Fluid, responsive web interfaces combining 3D particle depth, frosted glassmorphism, adaptive light/dark palettes, and tactile micro-interactions.',
    details:
      'Every interface is architected to feel alive at 60fps across mobile, tablet, and desktop — turning static pages into memorable spatial experiences.',
    image: `${import.meta.env.BASE_URL}images/realtime-web.jpg`,
    tags: ['Glassmorphism', '3D Motion', 'Responsive UX', 'Tailwind v4'],
    highlights: [
      'Seamless dual-theme color engines switching cursor trails, shaders, and gradients.',
      'GPU-accelerated particle layers that react cleanly to mouse velocity.',
      'Accessible contrast, crisp typography, and reduced-motion respect.',
      'Modular component layouts crafted for rapid iteration.',
    ],
  },
  {
    id: 'problem-solving',
    title: 'Problem Solving & Systems',
    category: 'problem',
    categoryLabel: 'Engineering',
    summary:
      'Breaking down complex UI, API, and state-sync challenges into reliable, clean, scalable frontend and backend architectures.',
    details:
      'Focused on algorithmic clarity, real-time error resilience, database security rules, and performance tuning so apps stay smooth as traffic grows.',
    image: `${import.meta.env.BASE_URL}images/problem-solving.jpg`,
    tags: ['Algorithms', 'Debugging', 'Architecture', 'Optimization'],
    highlights: [
      'Clean state decomposition preventing redundant re-renders and UI jank.',
      'Defensive validation on both browser inputs and backend endpoints.',
      'Scalable cloud patterns ready for concurrent real-time traffic.',
      'Methodical root-cause debugging across browsers and APIs.',
    ],
  },
  {
    id: 'frontend-development',
    title: 'Frontend Development',
    category: 'frontend',
    categoryLabel: 'Core Craft',
    summary:
      'End-to-end modern web development using React, TypeScript, HTML5, CSS3, Three.js WebGL shaders, Vite, and Node.js tooling.',
    details:
      'Building fast, SEO-friendly, modular web applications with code-splitting, strict typing, interactive 3D canvases, and clean deployment pipelines.',
    image: `${import.meta.env.BASE_URL}images/frontend-craft.jpg`,
    tags: ['React 19', 'TypeScript', 'Three.js', 'Vite & Node.js'],
    highlights: [
      'Strict TypeScript + modular component architecture.',
      'Vendor chunk splitting for rapid initial page loads.',
      'Interactive GLSL shader graphics alongside crisp semantic HTML.',
      'Production-ready deployment across Cloud Run and modern hosts.',
    ],
  },
  {
    id: 'sbi-bc-point',
    title: 'Veeresh Goud SBI BC Point',
    category: 'business',
    categoryLabel: 'Client Website',
    summary:
      '3D-animated service website for Grameena Seva Kendra in Ghattu, Telangana with direct inquiry routing and instant one-tap phone integration.',
    details:
      'Designed specifically for local accessibility and mobile visitors seeking banking and citizen service information quickly.',
    image: `${import.meta.env.BASE_URL}images/sparkle-3d.jpg`,
    tags: ['Local Business', '3D CSS', 'Mobile-First', 'Direct Calling'],
    highlights: [
      'Instant one-tap contact via 7619397346.',
      'Clear citizen service directory built for mobile-first visitors.',
      'Clean glassmorphic presentation elevating local digital trust.',
      'Fast static delivery optimized for low-bandwidth networks.',
    ],
  },
  {
    id: 'creator-3d-showcase',
    title: '3D Digital Creator Studio',
    category: 'webdesign',
    categoryLabel: '3D Showcase',
    summary:
      'Interactive product showcase concept blending luminous lighting, scroll choreography, and YouTube digital creator branding.',
    details:
      'Inspired by sleek industrial design language, combining spatial depth with engaging motion storytelling.',
    image: `${import.meta.env.BASE_URL}images/creator-studio.jpg`,
    tags: ['Three.js', 'Scroll UX', 'YouTube Brand', 'WebGL'],
    highlights: [
      'Alternating glassmorphic showcase panels with smooth reveal timing.',
      'Dynamic lighting highlights adapting to theme polarity.',
      'Integrated creator links connecting visitors straight to YouTube.',
      'Crafted as a living visual showcase without heavy assets.',
    ],
  },
];

export interface SkillGroup {
  title: string;
  accent: string;
  items: string[];
  icon: 'cloud' | 'sparkles' | 'cpu' | 'code';
}

export const SKILLS: SkillGroup[] = [
  {
    title: 'Weather Checking App',
    accent: 'from-cyan-500 to-blue-600',
    icon: 'cloud',
    items: [
      'Live Atmospheric API Integration',
      'Global City Search & Geocoding',
      '5-Day Forecast Dashboards',
      'Cached Real-Time Requests',
    ],
  },
  {
    title: 'Realtime Webdesigns',
    accent: 'from-violet-500 to-fuchsia-600',
    icon: 'sparkles',
    items: [
      'Frosted Glassmorphism Systems',
      'Adaptive Light & Dark Modes',
      '60fps Cursor & Scroll Motion',
      'Responsive Multi-Device Grids',
    ],
  },
  {
    title: 'Problem Solving',
    accent: 'from-amber-500 to-rose-500',
    icon: 'cpu',
    items: [
      'Structured Algorithmic Thinking',
      'Real-Time State Architecture',
      'Performance & Bundle Tuning',
      'Resilient API Error Handling',
    ],
  },
  {
    title: 'Frontend Development',
    accent: 'from-emerald-500 to-teal-600',
    icon: 'code',
    items: [
      'React 19, TypeScript & ES6+',
      'HTML5, CSS3 & Tailwind v4',
      'Three.js / WebGL Shaders',
      'Vite, Node.js & Cloud Hosting',
    ],
  },
];

export interface HighlightCard {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  image: string;
  accent: string;
}

export const HIGHLIGHTS: HighlightCard[] = [
  {
    id: 'hl-sparkle-3d',
    title: '3D Sparkle Constellation',
    subtitle: 'Interactive GPU particle depth reacting to every cursor move',
    tag: '3D WebGL',
    image: `${import.meta.env.BASE_URL}images/sparkle-3d.jpg`,
    accent: 'from-sky-400/80 to-indigo-500/80',
  },
  {
    id: 'hl-weather',
    title: 'Live Weather Intelligence',
    subtitle: 'Real-time atmospheric checking built for Ghattu & worldwide',
    tag: 'Weather App',
    image: `${import.meta.env.BASE_URL}images/weather-app.jpg`,
    accent: 'from-cyan-400/80 to-blue-600/80',
  },
  {
    id: 'hl-realtime',
    title: 'Realtime Webdesign Craft',
    subtitle: 'Fluid glass layers, glowing depth & instant responsiveness',
    tag: 'UI / UX',
    image: `${import.meta.env.BASE_URL}images/realtime-web.jpg`,
    accent: 'from-fuchsia-400/80 to-violet-600/80',
  },
  {
    id: 'hl-problem',
    title: 'Problem Solving Mindset',
    subtitle: 'Turning complex technical hurdles into crisp simple systems',
    tag: 'Engineering',
    image: `${import.meta.env.BASE_URL}images/problem-solving.jpg`,
    accent: 'from-amber-400/80 to-teal-500/80',
  },
  {
    id: 'hl-frontend',
    title: 'Modern Frontend Studio',
    subtitle: 'React, TypeScript, Tailwind & high-speed Vite architecture',
    tag: 'Frontend',
    image: `${import.meta.env.BASE_URL}images/frontend-craft.jpg`,
    accent: 'from-rose-400/80 to-cyan-500/80',
  },
  {
    id: 'hl-creator',
    title: 'Digital Creator Journey',
    subtitle: 'YouTube content creation & Google Local Guide Level 3',
    tag: 'Creator',
    image: `${import.meta.env.BASE_URL}images/creator-studio.jpg`,
    accent: 'from-pink-500/80 to-indigo-500/80',
  },
];
