import { UpdateCategoryBodyDto } from '../../dto';

export class UpdateCategoryCommand {
  public readonly name?: string;
  public readonly parentId?: string | null;

  constructor(
    public readonly userId: string,
    public readonly categoryId: string,
    body: UpdateCategoryBodyDto,
  ) {
    Object.assign(this, body);
  }
}
