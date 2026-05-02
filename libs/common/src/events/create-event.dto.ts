import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateEventDto {
  @ApiProperty({
    required: false,
    description:
      'Optional idempotency key. UUID will be generated when omitted.',
    example: '9f85a5de-66d2-4f4c-8a1e-95049f2ddbf4',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({
    description: 'Business event type.',
    example: 'user.registered',
  })
  @IsString()
  type: string;

  @ApiProperty({
    description: 'JSON-serializable event payload.',
    example: {
      message: 'New user registered',
      userId: 42,
    },
  })
  @IsObject()
  payload: Record<string, unknown>;
}
