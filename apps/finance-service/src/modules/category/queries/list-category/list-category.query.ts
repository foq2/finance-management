import { ListCategoryQueryDto } from '../../dto';

export class ListCategoryQuery {
  public readonly page: number;
  public readonly pageSize: number;
  public readonly parentId?: string;

  constructor(
    public readonly userId: string,
    query: ListCategoryQueryDto,
  ) {
    Object.assign(this, query);
  }
}
