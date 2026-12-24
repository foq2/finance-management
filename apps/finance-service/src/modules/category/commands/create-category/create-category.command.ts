import { CreateCategoryBodyDto } from '../../dto';

export class CreateCategoryCommand {
  public readonly name: string;
  public readonly parentId?: string | null;

  constructor(
    public readonly userId: string,
    body: CreateCategoryBodyDto,
  ) {
    Object.assign(this, body);
  }
}
