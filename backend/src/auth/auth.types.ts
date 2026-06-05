export interface AuthUserPayload {
  sub: string;
  username: string;
}

export interface AuthUserContext {
  id: string;
  username: string;
  displayName: string;
  warehouseId: string | null;
  roles: string[];
  permissions: string[];
  dataScopes: DataScopeEntry[];
}

export interface DataScopeEntry {
  scopeType: 'ALL' | 'WAREHOUSE' | 'OWNER';
  warehouseId?: string | null;
  ownerId?: string | null;
}
