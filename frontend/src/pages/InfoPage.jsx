import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, MessageCircle, ShieldCheck, Star, Truck } from 'lucide-react';
import './info-page.css';

export const infoPages = {
  contact: { title: 'Contact Littlefolk', description: 'Get help with an order, delivery, returns, or anything else about shopping with Littlefolk.' },
  'shipping-returns': { title: 'Delivery and Returns', description: 'Read Littlefolk delivery information and how to request help with an order or return.' },
  faq: { title: 'Frequently Asked Questions', description: 'Answers about Littlefolk orders, cash-on-delivery, tracking, accounts, and returns.' },
  privacy: { title: 'Privacy Policy', description: 'How Littlefolk uses account, order, and session information to operate the shop.' },
  terms: { title: 'Terms of Service', description: 'Terms for shopping with Littlefolk, including orders, prices, delivery, and cancellations.' },
};

export default function InfoPage({ slug, onNavigate }) {
  const [contact, setContact] = useState({ email: '', phone: '', whatsAppNumber: '' });
  const [contactState, setContactState] = useState({ busy: false, error: '', success: '' });
  const [feedbackState, setFeedbackState] = useState({ busy: false, submitted: false, error: '' });
  const contactParams = new URLSearchParams(window.location.search);
  const defaultOrderNumber = contactParams.get('orderNumber') || '';
  const defaultSubject = contactParams.get('subject') || (defaultOrderNumber ? `Complaint about order ${defaultOrderNumber}` : '');
  const activeWhatsAppNumber = contact.whatsAppNumber || '923461603215';
  const displayPhoneNumber = contact.phone || '+92 3327210720';
  const whatsAppAutoMsg = 'Hello Littlefolk! Thanks for contacting us. What can I help you with?';
  const whatsAppUrl = `https://wa.me/${activeWhatsAppNumber}?text=${encodeURIComponent(whatsAppAutoMsg)}`;

  useEffect(() => {
    if (slug !== 'contact') return;
    fetch('/api/v1/storefront/contact').then(response => response.ok ? response.json() : null).then(data => { if (data) setContact(data); }).catch(() => {});
  }, [slug]);

  async function submitContact(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setContactState({ busy: true, error: '', success: '' });
    try {
      const field = name => form.elements.namedItem(name)?.value?.trim() || '';
      const response = await fetch('/api/v1/storefront/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: field('name'), email: field('email'), subject: field('subject'), orderNumber: field('orderNumber'), message: field('message'), company: field('company') }) });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.message || 'Your message could not be sent. Please try again.');
      form.reset(); setContactState({ busy: false, error: '', success: 'Your form has been submitted. Our team will connect with you shortly.' });
    } catch (error) { setContactState({ busy: false, error: error.message || 'Please try again.', success: '' }); }
  }

  async function submitFeedback(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setFeedbackState({ busy: true, submitted: false, error: '' });
    try {
      const field = name => form.elements.namedItem(name)?.value?.trim() || '';
      const response = await fetch('/api/v1/storefront/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: field('feedbackName'), email: field('feedbackEmail'), subject: 'Customer Feedback', message: `Rating: ${field('rating')}/5\n\n${field('feedbackMessage')}`, company: '' }) });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.message || 'Your feedback could not be sent. Please try again.');
      form.reset(); setFeedbackState({ busy: false, submitted: true, error: '' });
    } catch (error) { setFeedbackState({ busy: false, submitted: false, error: error.message || 'Please try again.' }); }
  }

  const title = infoPages[slug]?.title || 'Littlefolk information';
  return <main className="info-page" id="top">
    <div className="info-breadcrumb"><a href="/" onClick={event => { event.preventDefault(); onNavigate('/'); }}><ArrowLeft size={14} /> Back to shop</a><span>/</span><span>{title}</span></div>
    <article className="info-card">
      <div className="info-eyebrow"><span /> LITTLEFOLK CUSTOMER CARE</div>
      <h1>{title}</h1>
      {slug === 'contact' && <>
        <p className="info-intro">We're here to help with product questions, order updates, and delivery or return requests. Fill out the contact form below and our team will get in touch with you shortly.</p>

        {contactState.success ? (
          <div className="contact-success-screen">
            <div className="contact-success-icon"><Check size={32} /></div>
            <h2>Your form has been submitted!</h2>
            <p>We can connect — our team will connect you very soon.</p>
            <button className="contact-submit" onClick={() => setContactState({ busy: false, error: '', success: '' })}>Send another message <ArrowRight size={16} /></button>
          </div>
        ) : (
          <form className="contact-form" onSubmit={submitContact}>
            <h2>Send us a message</h2><p>We'll use your email address to reply to this inquiry.</p>
            {contactState.error && <div className="contact-feedback error" role="alert">{contactState.error}</div>}
            <label className="contact-honeypot" aria-hidden="true">Company<input name="company" tabIndex="-1" autoComplete="off" /></label>
            <div className="contact-form-row"><label>Your name<input name="name" required minLength="2" maxLength="100" autoComplete="name" /></label><label>Email address<input name="email" required type="email" maxLength="254" autoComplete="email" /></label></div>
            <div className="contact-form-row"><label>Subject<input name="subject" required minLength="3" maxLength="160" defaultValue={defaultSubject} /></label><label>Order number (optional)<input name="orderNumber" maxLength="40" placeholder="LF-…" defaultValue={defaultOrderNumber} /></label></div>
            <label>Message<textarea name="message" required minLength="10" maxLength="4000" rows="5" /></label>
            <button className="contact-submit" disabled={contactState.busy}>{contactState.busy ? 'Sending…' : 'Send message'} <ArrowRight size={16} /></button>
          </form>
        )}

        <div className="feedback-section">
          <h2><Star size={20} /> Share your feedback</h2>
          <p>We'd love to hear about your experience with Littlefolk.</p>
          {feedbackState.submitted ? (
            <div className="contact-success-screen feedback-success">
              <div className="contact-success-icon"><Check size={32} /></div>
              <h3>Thank you for your feedback!</h3>
              <p>Your report has been submitted. Our team values your input and will use it to improve our services.</p>
              <button className="contact-submit" onClick={() => setFeedbackState({ busy: false, submitted: false, error: '' })}>Submit another feedback <ArrowRight size={16} /></button>
            </div>
          ) : (
            <form className="contact-form feedback-form" onSubmit={submitFeedback}>
              {feedbackState.error && <div className="contact-feedback error" role="alert">{feedbackState.error}</div>}
              <div className="contact-form-row"><label>Your name<input name="feedbackName" required minLength="2" maxLength="100" autoComplete="name" /></label><label>Email address<input name="feedbackEmail" required type="email" maxLength="254" autoComplete="email" /></label></div>
              <label>Rating<select name="rating" required><option value="">Select a rating</option><option value="5">⭐⭐⭐⭐⭐ Excellent</option><option value="4">⭐⭐⭐⭐ Good</option><option value="3">⭐⭐⭐ Average</option><option value="2">⭐⭐ Below Average</option><option value="1">⭐ Poor</option></select></label>
              <label>Your feedback<textarea name="feedbackMessage" required minLength="10" maxLength="4000" rows="4" placeholder="Tell us about your experience..." /></label>
              <button className="contact-submit" disabled={feedbackState.busy}>{feedbackState.busy ? 'Submitting…' : 'Submit feedback'} <ArrowRight size={16} /></button>
            </form>
          )}
        </div>

        <div className="contact-whatsapp-card">
          <div className="contact-whatsapp-icon"><MessageCircle size={28} /></div>
          <div className="contact-whatsapp-info">
            <h3>WhatsApp Support</h3>
            <p className="whatsapp-phone-display"><b>Phone / WhatsApp:</b> {displayPhoneNumber}</p>
            <p>Click below to chat with us directly on WhatsApp. Our team will contact you soon.</p>
          </div>
          <a className="whatsapp-direct-btn" href={whatsAppUrl}>
            <MessageCircle size={18} /> Chat on WhatsApp
          </a>
        </div>

        <p className="info-note">For your security, we may ask you to confirm the email address used at checkout before discussing an order.</p>
      </>}
      {slug === 'shipping-returns' && <>
        <p className="info-intro">Delivery and return details for orders placed through the Littlefolk online shop.</p>
        <section className="policy-section"><h2><Truck /> Delivery</h2><ul><li>Choose cash on delivery, Easypaisa, JazzCash, or bank transfer when available. Manual transfers are verified by the shop before confirmation.</li><li>The current checkout estimate is delivery within 24 hours. Delivery timing can depend on your location and courier availability.</li><li>Delivery costs Rs. 250 below Rs. 5,000 and is free for orders of Rs. 5,000 or more.</li><li>We may contact you using the phone number or email provided at checkout to confirm delivery details.</li></ul></section>
        <section className="policy-section"><h2><Check /> Returns and order changes</h2><ul><li>Placed orders can be edited or cancelled from Orders while they are still awaiting confirmation.</li><li>Once an order is confirmed or processed, use the Contact page to ask the shop for help.</li><li>For a return request, contact support within 7 days of delivery and include your order number and reason. The shop will confirm eligibility and next steps.</li><li>Items should be unused and in their original packaging unless the item arrived damaged or incorrect.</li></ul></section>
        <p className="info-note">For help, visit <a href="/pages/contact" onClick={event => { event.preventDefault(); onNavigate('/pages/contact'); }}>Contact Littlefolk</a>.</p>
      </>}
      {slug === 'faq' && <div className="faq-list">
        <section><h2>Do I need an account to place an order?</h2><p>No. Guest checkout is available. Enter the email and delivery details you want associated with the order.</p></section>
        <section><h2>How do I pay?</h2><p>Available options include cash on delivery, Easypaisa, JazzCash, and bank transfer. For a manual transfer, follow the account instructions shown at checkout and keep your receipt.</p></section>
        <section><h2>How do I check, edit, or cancel an order?</h2><p>Click the <b>Orders</b> button in the top navigation. You can view all your orders, check their live status, or edit and cancel any order while its status is Placed.</p></section>
        <section><h2>Can I change or cancel an order?</h2><p>You can edit or cancel an order while its status is Placed. Once it has been confirmed or processed, contact the shop for help.</p></section>
        <section><h2>What if I already have an account?</h2><p>Use Sign in with your registered email and password. If you forgot your password, request a verification code from the sign-in panel.</p></section>
        <section><h2>How much is delivery?</h2><p>Delivery is Rs. 250 for orders below Rs. 5,000 and free for orders of Rs. 5,000 or more.</p></section>
      </div>}
      {slug === 'privacy' && <>
        <p className="info-intro">This policy explains the information Littlefolk uses to provide the online shop.</p>
        <section className="policy-section"><h2>Information collected</h2><p>When you create an account, place an order, or send a support inquiry, the shop stores the details you submit, such as your name, email, phone number, delivery address, order items, message, and order status. Guest orders are associated with the email address entered at checkout.</p></section>
        <section className="policy-section"><h2>How it is used</h2><p>Order and account information is used to process purchases, manage deliveries, show order history, prevent unauthorized changes, and send order, sign-in, or password-reset emails when email service is configured.</p></section>
        <section className="policy-section"><h2>Storage and cookies</h2><p>Order and account records are stored in the shop database. A secure sign-in cookie keeps customer sessions active. Your shopping bag and favourites are saved in this browser so they remain available when you return.</p></section>
        <section className="policy-section"><h2>Payments and sharing</h2><p>The store does not collect card details. Manual payment references are used only to verify Easypaisa, JazzCash, or bank transfers. Order details are shared with delivery providers as needed to fulfil an order. The shop does not sell customer personal information.</p></section>
        <section className="policy-section"><h2>Your choices</h2><p>You can shop as a guest, sign out of your account, or contact the shop to request help with personal information associated with your account or order.</p></section>
      </>}
      {slug === 'terms' && <>
        <p className="info-intro">By placing an order, you agree to the following terms for using the Littlefolk online shop.</p>
        <section className="policy-section"><h2>Orders and availability</h2><p>Orders are requests to purchase the products shown at checkout. The shop may contact you to confirm delivery details. Product availability and prices can change; the total shown when your order is accepted is the amount due for that order.</p></section>
        <section className="policy-section"><h2>Payment and delivery</h2><p>Available payment methods are shown at checkout. Manual transfers remain pending until the shop verifies them. Delivery fees and estimates are shown at checkout and described on the Delivery and Returns page.</p></section>
        <section className="policy-section"><h2>Changes and cancellations</h2><p>You can edit or cancel an order while it is in Placed status. Changes are unavailable after the shop confirms or processes it. Contact the shop if you need assistance.</p></section>
        <section className="policy-section"><h2>Product information</h2><p>We aim to keep product descriptions, photographs, and prices accurate. Colours can look different across screens. Contact the shop before ordering if you need clarification about a product.</p></section>
        <section className="policy-section"><h2>Contact</h2><p>Questions about these terms can be sent through the Contact Littlefolk page.</p></section>
      </>}
      <div className="info-actions"><a href="/pages/contact" onClick={event => { event.preventDefault(); onNavigate('/pages/contact'); }}>Contact us <ArrowRight size={15} /></a><a href="/" onClick={event => { event.preventDefault(); onNavigate('/'); }}>Continue shopping <ArrowRight size={15} /></a></div>
      <p className="policy-updated"><ShieldCheck size={14} /> Store information for Littlefolk customers in Pakistan.</p>
    </article>
  </main>;
}
