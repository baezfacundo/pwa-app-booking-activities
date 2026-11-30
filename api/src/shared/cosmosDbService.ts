import { CosmosClient, Container, PatchOperation, ItemDefinition, SqlParameter } from '@azure/cosmos';
import { settings } from './settings';

function isCosmosNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const candidate = error as {
    statusCode?: number;
    code?: number | string;
    message?: string;
    body?: unknown;
  };

  const bodyText = typeof candidate.body === 'string'
    ? candidate.body
    : JSON.stringify(candidate.body ?? '');

  return candidate.statusCode === 404
    || candidate.code === 404
    || candidate.code === '404'
    || /not found/i.test(candidate.message ?? '')
    || /not found/i.test(bodyText);
}

export class CosmosDBService {
  private static client: CosmosClient | null = null;

  static getClient(): CosmosClient {
    if (!this.client) {
      settings.validate();
      this.client = new CosmosClient({
        endpoint: settings.COSMOS_DB_ENDPOINT,
        key: settings.COSMOS_DB_KEY,
      });
    }
    return this.client;
  }

  static getDatabase() {
    return this.getClient().database(settings.COSMOS_DB_DATABASE);
  }

  static getUsersContainer(): Container {
    return this.getDatabase().container(settings.COSMOS_DB_USERS_CONTAINER);
  }

  static getUserEmailLookupContainer(): Container {
    return this.getDatabase().container(settings.COSMOS_DB_USER_EMAIL_LOOKUP_CONTAINER);
  }

  static getWeeklyRosterContainer(): Container {
    return this.getDatabase().container(settings.COSMOS_DB_WEEKLY_ROSTER_CONTAINER);
  }

  static getUserMovementsContainer(): Container {
    return this.getDatabase().container(settings.COSMOS_DB_USER_MOVEMENTS_CONTAINER);
  }

  static getRefreshTokensContainer(): Container {
    return this.getDatabase().container(settings.COSMOS_DB_REFRESH_TOKENS_CONTAINER);
  }

  static getExceptionsContainer(): Container {
    return this.getDatabase().container(settings.COSMOS_DB_EXCEPTIONS_CONTAINER);
  }

  static getSettingsContainer(): Container {
    return this.getDatabase().container(settings.COSMOS_DB_SETTINGS_CONTAINER);
  }

  static getNotificationsContainer(): Container {
    return this.getDatabase().container(settings.COSMOS_DB_NOTIFICATIONS_CONTAINER);
  }

  static getPushSubscriptionsContainer(): Container {
    return this.getDatabase().container(settings.COSMOS_DB_PUSH_SUBSCRIPTIONS_CONTAINER);
  }

  static async executeQuery<T>(container: Container, query: string, parameters?: SqlParameter[]): Promise<T[]> {
    const { resources } = await container.items.query<T>({
      query,
      parameters,
    }).fetchAll();
    return resources;
  }

  static async getItem<T extends ItemDefinition>(container: Container, itemId: string, partitionKey: string): Promise<T> {
    try {
      const { resource } = await container.item(itemId, partitionKey).read<T>();
      if (!resource) throw new Error(`Item not found: ${itemId}`);
      return resource;
    } catch (error) {
      if (isCosmosNotFoundError(error)) {
        throw new Error(`Item not found: ${itemId}`);
      }

      throw error;
    }
  }

  static async createItem<T extends ItemDefinition>(container: Container, item: T): Promise<T> {
    const { resource } = await container.items.create<T>(item);
    if (!resource) throw new Error('Failed to create item');
    return resource;
  }

  static async replaceItem<T extends { id: string }>(container: Container, item: T, partitionKey: string): Promise<T> {
    const { resource } = await container.item(item.id, partitionKey).replace<T>(item);
    if (!resource) throw new Error('Failed to replace item');
    return resource;
  }

  static async updateItem<T extends ItemDefinition>(container: Container, itemId: string, partitionKey: string, patchOperations: PatchOperation[]): Promise<T> {
    const { resource } = await container.item(itemId, partitionKey).patch<T>(patchOperations);
    if (!resource) throw new Error('Failed to patch item');
    return resource;
  }

  static async deleteItem(container: Container, itemId: string, partitionKey: string): Promise<void> {
    await container.item(itemId, partitionKey).delete();
  }
}
