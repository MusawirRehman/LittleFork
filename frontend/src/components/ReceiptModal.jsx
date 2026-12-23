import { Printer, X } from 'lucide-react';

const money = value => `Rs. ${Number(value || 0).toLocaleString('en-PK')}`;

const defaultPaymentLabels = {
  cod: 'Cash on delivery',
  easypaisa: 'Easypaisa',
  upaisa: 'Upaisa',
  bank_transfer: 'Bank transfer',
};

export default function ReceiptModal({ order, paymentLabels = defaultPaymentLabels, onClose }) {
  if (!order) return null;

  const subtotal = order.subtotal ?? (order.items || []).reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const shipping = order.shipping ?? Math.max(0, (order.total || 0) - subtotal);
  const createdDate = order.createdAt ? new Date(order.createdAt).toLocaleString() : new Date().toLocaleString();

  return (
    <div
      className="overlay modal-overlay receipt-modal-overlay"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="receipt-dialog" role="dialog" aria-label={`Receipt for order ${order.orderNumber}`}>
        <div className="receipt-actions-bar no-print">
          <button type="button" className="admin-btn-primary" onClick={() => window.print()}>
            <Printer size={15} /> Print / Save Receipt
          </button>
          <button type="button" className="modal-close icon-button receipt-close-btn" onClick={onClose} aria-label="Close receipt">
            <X size={19} />
          </button>
        </div>

        <div className="receipt-sheet" id="printable-receipt">
          <div className="receipt-brand-header">
            <div>
              <div className="receipt-brand-name">little<span>folk</span>®</div>
              <p className="receipt-tagline">Considered goods for everyday living · Pakistan</p>
            </div>
            <div className="receipt-doc-title">
              <span>ORDER RECEIPT</span>
              <b>{order.orderNumber}</b>
            </div>
          </div>

          <div className="receipt-meta-grid">
            <div>
              <small>ORDER DATE</small>
              <b>{createdDate}</b>
            </div>
            <div>
              <small>ORDER STATUS</small>
              <b style={{ textTransform: 'capitalize' }}>{order.status || 'placed'}</b>
            </div>
            <div>
              <small>PAYMENT METHOD</small>
              <b>{paymentLabels[order.paymentMethod] || order.paymentMethod || 'Cash on delivery'}</b>
            </div>
            <div>
              <small>PAYMENT STATUS</small>
              <b style={{ textTransform: 'capitalize' }}>{order.paymentStatus || 'pending'}</b>
            </div>
          </div>

          {(order.shippingAddress || order.email) && (
            <div className="receipt-customer-box">
              <small>CUSTOMER &amp; DELIVERY DETAILS</small>
              <div>
                <b>{order.shippingAddress?.name || 'Customer'}</b>
                {order.email && <span> · {order.email}</span>}
                {order.shippingAddress?.phone && <span> · {order.shippingAddress.phone}</span>}
              </div>
              {order.shippingAddress?.line1 && (
                <p>
                  {order.shippingAddress.line1}
                  {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}
                  {order.shippingAddress.city ? `, ${order.shippingAddress.city}` : ''}
                  {order.shippingAddress.postalCode ? ` ${order.shippingAddress.postalCode}` : ''}
                </p>
              )}
              {order.paymentReference && <p>Payment Reference: <b>{order.paymentReference}</b></p>}
            </div>
          )}

          <table className="receipt-items-table">
            <thead>
              <tr>
                <th>Item</th>
                <th style={{ textAlign: 'center' }}>Qty</th>
                <th style={{ textAlign: 'right' }}>Unit Price</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {(order.items || []).map((item, idx) => (
                <tr key={idx}>
                  <td>{item.name}</td>
                  <td style={{ textAlign: 'center' }}>{item.quantity}</td>
                  <td style={{ textAlign: 'right' }}>{money(item.unitPrice)}</td>
                  <td style={{ textAlign: 'right' }}>{money(item.unitPrice * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="receipt-totals-box">
            <div className="receipt-total-row">
              <span>Subtotal</span>
              <b>{money(subtotal)}</b>
            </div>
            <div className="receipt-total-row">
              <span>Delivery</span>
              <b>{shipping > 0 ? money(shipping) : 'Free'}</b>
            </div>
            <div className="receipt-total-row grand">
              <span>Total Paid / Due</span>
              <b>{money(order.total)}</b>
            </div>
          </div>

          <div className="receipt-footer-note">
            <p>Thank you for shopping with Littlefolk. Keep this receipt for your records.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
