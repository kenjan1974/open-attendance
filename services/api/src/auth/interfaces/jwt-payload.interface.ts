export interface JwtPayload {
  /** employee.id */
  sub: string;
  /** 員工編號 */
  empNo: string;
  /** 員工姓名 */
  name: string;
  /** 角色：1=管理員, 2=一般員工, 99=老闆 */
  role: number;
}
