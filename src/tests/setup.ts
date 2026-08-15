// jsdom n'implemente pas IndexedDB. Sans cette implementation, les tests de la
// couche de stockage ne s'executeraient pas du tout - et un test qui ne s'execute
// pas ne protege rien.
import 'fake-indexeddb/auto'
