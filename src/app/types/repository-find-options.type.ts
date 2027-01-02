export interface RepositoryWhere {
  element: string;
  value: string | number | Array<string | number>;
  /** `like`: contains. `tag`: has the tag, whatever the source calls it. */
  specialType?: 'like' | 'tag';
}

export interface RepositoryOrder {
  element: string;
  sort: 'ASC' | 'DESC';
}

export interface RepositoryRelation {
  [key: string]: boolean;
}

export interface RepositoryFindOptions {
  where?: RepositoryWhere[];
  skip?: number;
  take?: number;
  order?: RepositoryOrder;
  relations?: RepositoryRelation;
}
