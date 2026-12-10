// What the site shows until you publish your own content from the admin.
// Services, categories and skills are carried over from the original template.

export const defaultContent = {
  rev: 0,
  site: {
    name: 'Leevayle',
    role: 'Digital marketing, graphic design, video editing, software development and photography',
    rotatingWords: ['design solutions.', 'creative ideas.', 'professional content.'],
    intro:
      "I'm Leevayle. I help people and brands get noticed through digital marketing, graphic design, video editing, software development and photography.",
    email: '',
    phone: '',
    location: '',
    socials: [],
    ctaTitle: 'Want to discuss a project?',
    availability: { show: false, text: 'Available for new projects' },
    turnstileSiteKey: '',
    // Search and sharing. Managed in Admin, Settings.
    seo: { url: '', title: '', description: '', image: '', noindex: false, googleVerification: '', bingVerification: '' },
  },
  categories: [
    { id: 'design', label: 'UI/UX Design' },
    { id: 'branding', label: 'Branding' },
    { id: 'illustration', label: 'Web Development' },
    { id: 'photo', label: 'Photography' },
  ],
  projects: [
    { id: 'painting', title: 'Painting', subtitle: 'Design', categories: ['design', 'illustration'], image: '/images/portfolio/1.jpg', images: [], summary: '', client: '', year: '', link: '', status: 'published' },
    { id: 'web-app', title: 'Web app', subtitle: 'Development', categories: ['branding'], image: '/images/portfolio/4.jpg', images: [], summary: '', client: '', year: '', link: '', status: 'published' },
    { id: 'business', title: 'Business', subtitle: 'Marketing', categories: ['illustration'], image: '/images/portfolio/3.jpg', images: [], summary: '', client: '', year: '', link: '', status: 'published' },
    { id: 'portfolio', title: 'Portfolio', subtitle: 'Design', categories: ['design', 'branding'], image: '/images/portfolio/5.jpg', images: [], summary: '', client: '', year: '', link: '', status: 'published' },
    { id: 'modern-web', title: 'Modern web', subtitle: 'SEO', categories: ['illustration'], image: '/images/portfolio/6.jpg', images: [], summary: '', client: '', year: '', link: '', status: 'published' },
    { id: 'agency-web', title: 'Agency web', subtitle: 'Design', categories: ['design', 'photo'], image: '/images/portfolio/7.jpg', images: [], summary: '', client: '', year: '', link: '', status: 'published' },
  ],
  services: [
    { id: 'web-development', icon: 'layout', title: 'Web Development', description: 'Fast, responsive websites and web apps built around your brand and goals.', status: 'published' },
    { id: 'digital-marketing', icon: 'megaphone', title: 'Digital Marketing', description: 'Campaigns across social media, search and email that bring the right people to you.', status: 'published' },
    { id: 'graphics-design', icon: 'layers', title: 'Graphics Design', description: 'Posters, social graphics and print layouts that look sharp and stay consistent.', status: 'published' },
    { id: 'branding-design', icon: 'anchor', title: 'Branding Design', description: 'Logos and brand kits that make your business easy to recognise.', status: 'published' },
    { id: 'video-marketing', icon: 'video', title: 'Video Marketing', description: 'Edited videos for ads, social media and product launches.', status: 'published' },
    { id: 'app-design', icon: 'smartphone', title: 'App Design', description: 'Clear interface design for mobile apps, from first sketch to final screens.', status: 'published' },
  ],
  about: {
    name: 'Leevayle',
    headline: 'I create premium designs and technology',
    photo: '',
    bio: "I'm Leevayle, a creative who works across digital marketing, graphic design, video editing, software development and photography.\n\nI like projects where these skills overlap: a brand that needs a logo, a website and a launch video, or a product that needs photos and a campaign. Tell me what you're building and I'll help you finish it.",
    focus: ['Digital marketing', 'Graphic design', 'Video editing', 'Software development', 'Photography'],
    experience: [],
    skills: [
      { id: 'business-strategy', label: 'Business Strategy', percent: 80 },
      { id: 'design', label: 'Design', percent: 90 },
      { id: 'digital-strategy', label: 'Digital Strategy', percent: 75 },
      { id: 'development', label: 'Development', percent: 85 },
    ],
  },
  posts: [],
  // One entry per CV version. Upload the files in the admin under CV.
  cvs: [
    { id: 'digital-marketing', title: 'Digital marketing', description: 'Campaigns, content and social media.', fileId: '', fileName: '', size: 0, status: 'published' },
    { id: 'software-development', title: 'Software development', description: 'Web and app projects.', fileId: '', fileName: '', size: 0, status: 'published' },
  ],
};
