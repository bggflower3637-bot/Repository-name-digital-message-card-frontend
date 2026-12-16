// One readiness rule for navigation and the final review button.
export function requestDetailsError({email='',phone='',externalOrder=false,orderReference='',customerName=''}) {
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))return 'Enter your email address for this request.';
 if(phone.trim()&&(!/^[+\d() .-]+$/.test(phone.trim())||phone.replace(/\D/g,'').length<7||phone.replace(/\D/g,'').length>15))return 'Enter a valid phone number, including the country code when needed.';
 if(externalOrder&&(!/^[a-zA-Z0-9][a-zA-Z0-9 #_-]{3,99}$/.test(orderReference.trim())||!customerName.trim()))return 'Enter your order number and the name used on that order.';
 return '';
}
