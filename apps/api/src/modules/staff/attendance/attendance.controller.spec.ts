import { REQUIRED_ROLES } from '../../../common/decorators/roles.decorator';
import { AttendanceController } from './attendance.controller';

describe('AttendanceController mutation roles', () => {
  it('restricts attendance updates and deletion to managers', () => {
    expect(Reflect.getMetadata(REQUIRED_ROLES, AttendanceController.prototype.update)).toEqual(['manager']);
    expect(Reflect.getMetadata(REQUIRED_ROLES, AttendanceController.prototype.delete)).toEqual(['manager']);
  });
});
