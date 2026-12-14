import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateClientDto } from './client-input.dto';

describe('UpdateClientDto', () => {
  it('rejects server-owned branch and client-code fields', async () => {
    const dto = plainToInstance(UpdateClientDto, {
      firstName: 'Ada',
      branchId: 'another-branch',
      code: 'CLI-0001',
    });

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors.map((error) => error.property)).toEqual(expect.arrayContaining(['branchId', 'code']));
  });
});
