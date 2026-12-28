export const messages={
 pending:'We’re checking your payment. Please don’t pay again while we verify it.',
 recovering:'Payment received. We’re resuming your card. Please don’t pay again.',
 review:'Your order is under review. Check My Cards for an update. No further payment is needed.',
 ready:'Your card is ready for you to review.',
 refund_approved:'Your refund has been approved. We’ll update this order when processing is complete.',
 refund_pending:'Your refund has been approved. We’ll update this order when processing is complete.',
 refund_review:'We’re checking the status of your refund. Check My Cards for updates.',
 refunded:'Your refund was issued to your original payment method. Your bank may take time to show it.'
};
export const updating=state=>['recovering','review','refund_approved','refund_pending','refund_review'].includes(state);
