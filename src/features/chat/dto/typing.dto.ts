import { IsInt, Min } from 'class-validator';

export class TypingDto {
  @IsInt()
  @Min(1)
  receiverId: number;
}
