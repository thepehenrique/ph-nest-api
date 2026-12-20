import { IsInt, Min } from 'class-validator';

export class CallRequestDto {
  @IsInt()
  @Min(1)
  receiverId: number;
}
