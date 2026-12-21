/**
 * Authentication module
 */

const encoder = new TextEncoder();

export class Auth {
  constructor(env) {
    this.env = env;
  }

  authenticate(request) {
    const authHeader = request.headers.get('Authorization');
    
    if (!this.env.PASSWORD || !authHeader || !authHeader.startsWith('Basic ')) {
      return { success: false };
    }

    try {
      const base64Credentials = authHeader.slice(6);
      const credentials = atob(base64Credentials);
      const separator = credentials.indexOf(':');
      if (separator < 0) return { success: false };
      const username = credentials.slice(0, separator);
      const password = credentials.slice(separator + 1);

      const validUsername = this.env.USERNAME || 'admin';

      const supplied = encoder.encode(password);
      const expected = encoder.encode(this.env.PASSWORD);
      const sameLength = supplied.byteLength === expected.byteLength;
      // Workers requires equal-length buffers. Always run the comparison.
      const matches = crypto.subtle.timingSafeEqual(supplied, sameLength ? expected : supplied);

      if (username === validUsername && sameLength && matches) {
        return { success: true, username };
      }

      return { success: false };
    } catch (error) {
      console.error('Auth error:', error);
      return { success: false };
    }
  }
}
