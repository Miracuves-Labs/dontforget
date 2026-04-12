import type {
  Attachment,
  ListMember,
  RecurringTemplate,
  SharedList,
} from '../types';

export type DeepLinkTarget = {
  listId: string;
  reminderId?: string;
  url: string;
};

export interface ListRepository {
  getSharedLists(userId: string): Promise<SharedList[]>;
  createSharedList(
    userId: string,
    input: Pick<SharedList, 'name' | 'description'> & {
      memberUserIds?: string[];
    },
  ): Promise<SharedList>;
  addMember(
    listId: string,
    member: Pick<ListMember, 'userId' | 'role'>,
  ): Promise<SharedList>;
  getAttachments(listId: string): Promise<Attachment[]>;
  getRecurringTemplates(): Promise<RecurringTemplate[]>;
  getDeepLinkForList(listId: string): Promise<DeepLinkTarget>;
  getDeepLinkForReminder(reminderId: string): Promise<DeepLinkTarget>;
}
