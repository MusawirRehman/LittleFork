const labels = {
  cod: 'Cash on delivery',
  easypaisa: 'Easypaisa',
  upaisa: 'Upaisa',
  bank_transfer: 'Bank transfer',
};

export function getPaymentMethod(id) {
  if (!labels[id]) return null;
  if (id === 'cod') {
    return {
      id,
      label: labels[id],
      available: true,
      instructions: 'Pay the full order total in cash directly to the courier when your parcel arrives.',
    };
  }

  const prefix = id === 'bank_transfer' ? 'BANK' : id.toUpperCase();
  const accountName = process.env[`${prefix}_ACCOUNT_NAME`]?.trim() || 'Littlefolk Store';
  const defaultNumber = id === 'bank_transfer' ? '355142178' : '03327210720';
  const accountNumber = process.env[`${prefix}_ACCOUNT_NUMBER`]?.trim() || defaultNumber;
  const bankName = id === 'bank_transfer' ? (process.env.BANK_NAME?.trim() || 'UBL Bank') : '';
  const iban = id === 'bank_transfer' ? (process.env.BANK_IBAN?.trim() || 'PK30UNIL0109000355142178') : '';

  const details = [
    bankName && `Bank: ${bankName}`,
    `Account Title: ${accountName}`,
    `Account / Mobile Number: ${accountNumber}`,
    iban && `IBAN: ${iban}`,
  ].filter(Boolean).join('\n');

  return {
    id,
    label: labels[id],
    available: Boolean(accountNumber),
    accountName,
    accountNumber,
    bankName: bankName || undefined,
    iban: iban || undefined,
    instructions: `Transfer the order total using ${labels[id]}:\n${details}\n\nEnter your Transaction Reference / ID below before submitting your order.`,
  };
}

export function getPaymentMethods() {
  return Object.keys(labels).map(getPaymentMethod);
}
