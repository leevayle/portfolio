import { useTitle } from '../lib/useTitle.js';
import { useContent } from '../lib/content.jsx';

export default function Privacy() {
  const { content } = useContent();
  const name = content?.site?.name || 'this site';
  useTitle(`Privacy Policy · ${name}`);

  return (
    <article className="container prose" style={{ paddingTop: 48, paddingBottom: 80, maxWidth: 720 }}>
      <h1>Privacy Policy</h1>
      <p className="field-hint" style={{ fontSize: '0.85rem', opacity: 0.85 }}>
        Last updated: December 2026. Please read this policy carefully. It describes how information is collected, used, stored and shared when you visit or interact with this portfolio website (the “Site”).
      </p>

      <h2>1. Introduction and scope</h2>
      <p>
        This Privacy Policy applies to the Site operated by the site owner (“we”, “us”, “our”). It covers visitors to the public pages, people who send messages through the contact form, people who download curriculum vitae (CV) files, and the limited technical logs generated while the Site is served. This policy does not apply to third-party websites that may be linked from the Site, including social networks, project demos, or external articles.
      </p>
      <p>
        By using the Site you acknowledge that you have read this policy. If you do not agree with the practices described here, please do not use the Site or submit personal information through the contact form.
      </p>

      <h2>2. Information we collect</h2>
      <h3>2.1 Information you provide voluntarily</h3>
      <p>
        When you use the contact form you may provide your name, email address, subject line and message body. That information is stored so that the site owner can read and, if appropriate, reply to your message. Messages are retained for a limited period (typically up to one year) and then deleted, unless a longer retention is required for a legitimate ongoing correspondence or legal obligation.
      </p>
      <p>
        You may also choose to download one or more CV files. The act of downloading is recorded in aggregate and, where technical systems allow, with limited technical identifiers so that the site owner can understand which versions of a CV are of interest. The CV files themselves are documents you request; we do not place additional tracking inside the files beyond ordinary server delivery.
      </p>

      <h3>2.2 Information collected automatically</h3>
      <p>
        Like most websites, the Site automatically receives certain technical information when your browser or device requests a page. This may include:
      </p>
      <ul>
        <li>Internet Protocol (IP) address;</li>
        <li>approximate geographic region or country derived from the IP address (for example via Cloudflare edge data);</li>
        <li>browser type and version, operating system, and whether the device is generally mobile or desktop;</li>
        <li>the page path requested, the time of the request, and the referring page if your browser sends a Referer header;</li>
        <li>standard HTTP headers used for security and delivery (including those provided by Cloudflare such as CF-Connecting-IP and CF-IPCountry).</li>
      </ul>
      <p>
        This technical data is used to operate the Site reliably, to detect abuse, to understand aggregate usage (for example which projects or pages are viewed most often), and to support the site owner’s analytics view in the private admin area. It is not sold or used to build advertising profiles about you.
      </p>

      <h3>2.3 Cookies and similar technologies</h3>
      <p>
        The public Site is designed to work with minimal or no cookies for ordinary browsing. A theme preference (light or dark) may be stored locally in your browser so that your choice persists between visits; that preference stays on your device. The admin area uses a secure, HttpOnly session cookie after sign-in so that the site owner remains authenticated; that cookie is not set for ordinary visitors. Optional spam-protection services such as Cloudflare Turnstile may set their own cookies or tokens when the contact form is protected; those are governed by Cloudflare’s terms and privacy notices.
      </p>

      <h2>3. How we use information</h2>
      <p>We use the information described above to:</p>
      <ul>
        <li>deliver and maintain the Site and its content;</li>
        <li>respond to messages you send through the contact form;</li>
        <li>understand aggregate interest in CV downloads and project pages;</li>
        <li>protect the Site against spam, abuse and unauthorised access;</li>
        <li>comply with applicable law and enforce the site owner’s legitimate interests in operating a professional portfolio.</li>
      </ul>
      <p>
        We do not use contact-form messages or technical logs for automated decision-making that produces legal or similarly significant effects about you. We do not sell personal information.
      </p>

      <h2>4. Legal bases (where applicable)</h2>
      <p>
        Where data-protection law requires a legal basis (for example under the GDPR or UK GDPR for visitors in the European Economic Area or United Kingdom), processing is based on: (a) our legitimate interests in operating, securing and improving a professional portfolio website and responding to genuine enquiries; (b) your consent where you voluntarily submit a contact message or download a CV; and (c) compliance with legal obligations where retention or disclosure is required by law. You may object to processing based on legitimate interests where your particular situation warrants it, subject to compelling grounds or legal requirements.
      </p>

      <h2>5. Sharing of information</h2>
      <p>
        Information is processed by the infrastructure that hosts the Site. In particular, the Site is designed to run on Cloudflare Pages and related Cloudflare services (including KV storage for content and analytics aggregates). Cloudflare acts as a processor for hosting, security and edge delivery. Their privacy documentation describes how they handle data at the edge.
      </p>
      <p>
        We do not share contact-form messages or detailed visit logs with third parties for their own marketing. We may disclose information if required by law, regulation, legal process or governmental request, or to protect the rights, property or safety of the site owner or others. Aggregated, non-identifying statistics (for example “number of visits to the portfolio page”) may be used without restriction.
      </p>

      <h2>6. International transfers</h2>
      <p>
        The Site is served from a global content-delivery network. Technical data and stored content may be processed in data centres outside your country of residence, including in the United States and other jurisdictions. Where required, we rely on appropriate safeguards such as standard contractual clauses or the relevant service provider’s certified mechanisms for international transfers.
      </p>

      <h2>7. Retention</h2>
      <p>
        Contact messages are kept for a limited period (typically up to one year) unless a longer period is needed for an ongoing conversation or legal reason. Analytics events and related aggregates are capped in volume so that storage remains within free-tier limits; older detailed events are discarded as newer ones arrive. Session cookies for the admin area expire according to their configured lifetime (for example seven days of inactivity or explicit sign-out). Backup copies of site content, if created by the site owner, are under the site owner’s control and should be handled with care.
      </p>

      <h2>8. Security</h2>
      <p>
        We take reasonable technical and organisational measures to protect information against unauthorised access, alteration, disclosure or destruction. These include HTTPS delivery, secure session cookies for the admin area, password-protected admin access, and infrastructure-level protections provided by Cloudflare. No method of transmission or storage is completely secure; you use the Site at your own risk. If you believe a security incident has affected your information, please contact the site owner using the contact details on the Site.
      </p>

      <h2>9. Your rights</h2>
      <p>
        Depending on your location, you may have rights to access, correct, delete or restrict processing of personal information about you, to object to certain processing, and to data portability. You may also have the right to lodge a complaint with a supervisory authority. To exercise rights relating to information held through this Site, contact the site owner via the contact form or the email address published on the Site. We will respond within a reasonable period and in accordance with applicable law. We may need to verify your identity before fulfilling certain requests.
      </p>
      <p>
        If you have submitted a contact message and wish it to be deleted, say so clearly in a follow-up message or request. Technical logs that no longer identify you, or that are needed for security and integrity, may be retained in aggregated or anonymised form.
      </p>

      <h2>10. Children’s privacy</h2>
      <p>
        The Site is aimed at a general professional audience and is not directed at children under 16 (or the equivalent minimum age in your jurisdiction). We do not knowingly collect personal information from children. If you believe a child has provided personal information through the Site, please contact us so that we can delete it.
      </p>

      <h2>11. Third-party links and embedded content</h2>
      <p>
        The Site may link to external websites, project demos, social profiles, or embed content such as videos from YouTube or Vimeo. Those third parties have their own privacy practices. We are not responsible for the content or privacy practices of sites we do not control. Review their policies before interacting with them.
      </p>

      <h2>12. Changes to this policy</h2>
      <p>
        We may update this Privacy Policy from time to time to reflect changes in the Site, in law, or in our practices. The “Last updated” date at the top will change when material revisions are made. Continued use of the Site after an update constitutes acceptance of the revised policy where permitted by law. For significant changes we may provide additional notice on the Site.
      </p>

      <h2>13. Contact</h2>
      <p>
        Questions about this Privacy Policy or about personal information processed in connection with the Site can be sent through the contact form on the Site or to the email address published in the contact or about sections. Please include enough detail for us to understand and respond to your request.
      </p>

      <h2>14. Additional notes for completeness</h2>
      <p>
        Analytics on this Site are first-party and limited. They are intended to give the site owner a practical view of traffic, popular pages, CV download interest, approximate geography and device type — not to track you across the web or to build a marketing profile. IP addresses and user-agent strings are technical identifiers; they can sometimes be linked to an individual when combined with other information, which is why they are treated carefully and capped in retention. Country and city (when available) come from edge provider data and are approximate.
      </p>
      <p>
        The admin area is private. Only someone with the admin password (and any additional access controls the site owner configures, such as Cloudflare Access) can view messages, analytics and content management tools. Active admin sessions can be listed and revoked from within Settings.
      </p>
      <p>
        If you are a recruiter or potential client downloading a CV, the download event may be recorded so that the site owner knows which version was of interest. That does not give the site owner your identity beyond what your network and browser already expose to any website.
      </p>
      <p>
        This policy is provided in good faith to explain practices in plain language. It is not legal advice. If you need advice about your own compliance obligations, consult a qualified professional in your jurisdiction.
      </p>
      <p style={{ fontSize: '0.8rem', opacity: 0.75, marginTop: 32 }}>
        End of Privacy Policy. The Site owner reserves the right to refuse service or block access where use of the Site appears abusive, automated at harmful scale, or contrary to applicable law. Thank you for reading.
      </p>
    </article>
  );
}
