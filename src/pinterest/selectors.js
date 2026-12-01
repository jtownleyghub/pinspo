// Every assumption about Pinterest's page structure lives here, so a Pinterest redesign is a one-file fix.

export const SELECTORS = {
  pinAnchor: 'a[href*="/pin/"]',
  pinImage: 'img[src*="pinimg.com"], img[srcset*="pinimg.com"]',
  signinOverlay: [
    '[data-test-id="fullPageSignupModal"]',
    '[data-test-id="signup"]',
    '[data-test-id="login-modal"]',
    '[role="dialog"] input[type="password"]',
    '[role="dialog"] input[type="email"]',
  ],
  captchaFrame: ['iframe[src*="captcha"]', 'iframe[title*="challenge" i]'],
};

export const CAPTCHA_TEXT = /unusual activity|verify (that )?you('| a)re (a )?human|are you a robot/i;
export const SIGNIN_PATH = /^\/(login|signup)(\/|$)/;

// Pin page details. Signed-out pages carry meta tags; signed-in pages (checked live, Nov 2026)
// have none and render the details into data-test-id elements instead, so both are read.
export const DETAIL = {
  title: 'meta[property="og:title"]',
  description: 'meta[property="og:description"]',
  image: 'meta[property="og:image"]',
  url: 'meta[property="og:url"]',
  source: ['meta[name="pinterestapp:source"]', 'meta[property="og:see_also"]'],
  ready: '[data-test-id="closeup-image"], [data-test-id="closeup-title"], meta[property="og:image"]',
  titleEl: ['[data-test-id="closeup-title"]', 'h1'],
  descriptionEl: ['[data-test-id="description-content-container"]'],
  imageEl: ['[data-test-id="closeup-image-main"] img', '[data-test-id="closeup-image"] img'],
  sourceEl: ['[data-test-id="closeup-image-overlay-layer-domain-link-button"] a[href^="http"]'],
};

// Pinterest's accessible names for grid cards end with this; it isn't part of the title.
export const LABEL_SUFFIX = /\s*pin page$/i;
