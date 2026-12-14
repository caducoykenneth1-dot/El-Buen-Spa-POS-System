export interface TokenPayload {
  sub: string;
  email: string;
  branchId: string;
  roles: string[];
  sid: string;
  tokenType: 'access' | 'refresh';
}