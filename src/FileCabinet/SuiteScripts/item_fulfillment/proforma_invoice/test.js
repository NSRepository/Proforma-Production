// Test the suggestInvoices function
const result = suggestInvoices([70,43,22,34,55,66,33,44], 100);
console.log(`Suggested Invoices: ${result}`);

function suggestInvoices(invoices, paymentAmount) {
  const MAX_INVOICES = 2;

  // key   = sum
  // value = array of invoice indices used to form that sum
  const sumKey = Array.from({ length: MAX_INVOICES + 1 }, () => new Map());
  // Base case: sum 0 using 0 invoices
  sumKey[0].set(0, []);
  const maxInvoice = Math.max(...invoices);

  for (let i = 0; i < invoices.length; i++) {
    const amount = invoices[i];

    // Iterate backwards to avoid reusing the same invoice
    for (let k = MAX_INVOICES - 1; k >= 0; k--) {
      for (const [sum, suggestedInvoices] of sumKey[k]) {
        const newSum = sum + amount;
        // Store only if this sum has not been seen for k+1 invoices
        if (!sumKey[k + 1].has(newSum)) {
          sumKey[k + 1].set(newSum, [...suggestedInvoices, i]);
        }
      }
    }
  }

  // Find the closest sum to paymentAmount
  let bestDiff = Infinity;
  let bestInv = [];

  for (let k = 1; k <= MAX_INVOICES; k++) {
    for (const [sum, suggestedInvoices] of sumKey[k]) {
      const diff = Math.abs(paymentAmount - sum);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestInv = suggestedInvoices;
      }
    }
  }

  // Return the selected invoice amounts
  return bestInv.map(index => invoices[index]);
}
