const { toAuthUser } = require('./web/lib/auth/types.js');

// Simulate the session user object that Better Auth would return
const sessionUser = { 
  id: '6b2c1fac671bde7e9412339a', 
  name: 'testcase', 
  email: 'testcase@gmail.com', 
  role: 'admin', 
  image: null 
};

const result = toAuthUser(sessionUser);
console.log('toAuthUser result:', JSON.stringify(result, null, 2));
console.log('Role in result:', result?.role);

// Also test with role having trailing space (defense-in-depth)
const sessionUserWithSpace = { 
  id: '6b2c1fac671bde7e9412339a', 
  name: 'testcase', 
  email: 'testcase@gmail.com', 
  role: 'admin ', 
  image: null 
};

const result2 = toAuthUser(sessionUserWithSpace);
console.log('\ntoAuthUser with role "admin " (trailing space):', JSON.stringify(result2, null, 2));
console.log('Role in result:', result2?.role);

// Test with other roles
const storeManagerUser = { 
  id: '123', 
  name: 'store', 
  email: 'store@example.com', 
  role: 'store_manager', 
  image: null 
};
const result3 = toAuthUser(storeManagerUser);
console.log('\ntoAuthUser with store_manager:', JSON.stringify(result3, null, 2));
console.log('Role in result:', result3?.role);

const customerUser = { 
  id: '456', 
  name: 'customer', 
  email: 'customer@example.com', 
  role: 'customer', 
  image: null 
};
const result4 = toAuthUser(customerUser);
console.log('\ntoAuthUser with customer:', JSON.stringify(result4, null, 2));
console.log('Role in result:', result4?.role);