// Everything about you that appears on the site, in one place.
// Everything here is public. Never add a phone number or a home address.
export const profile = {
  name: 'Ayush Thakur',
  role: 'Computer science undergraduate in India',
  headline: 'I’m Ayush. I build software that shows its working.',
  intro:
    'I’m a computer science undergraduate in India. I’d rather take a few projects a long way than start many, so each one here comes with something you can check: a live demo, a test suite, or a second opinion on the maths.',
  about: [
    'I like problems where “it seems to work” isn’t good enough. AstroNotes has two orbit engines, one in Rust and one in TypeScript, and the build fails if they disagree. autodep has to decide when a package name is too suspicious to install, and say why.',
    'I work on Ubuntu with the Zed editor, mostly in TypeScript, Python and Rust.',
  ],
  lookingFor:
    'I’m looking for internships and new-grad roles in software engineering, developer tools and machine learning.',
  email: 'ayushthakur566@gmail.com',
  github: 'https://github.com/iayush-2005',
  linkedin: 'https://www.linkedin.com/in/a-143-t/',
  // To add a CV: put cv.pdf in public/ and change null to '/cv.pdf'.
  cv: null as string | null,
  // To add a photo: put a square photo.jpg (about 480 × 480) in public/images/
  // and change null to '/images/photo.jpg'. Until then nothing is shown.
  photo: null as string | null,
};
