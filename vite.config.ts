import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    // La cible est un parc majoritairement Android d'entree de gamme sur donnees
    // mobiles payees au volume : la taille du bundle est une metrique produit
    // (revue, section 4.3), pas un detail de build.
    target: 'es2022',
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/tests/setup.ts'],
    include: [
      'src/**/__tests__/**/*.test.ts',
      'src/**/__tests__/**/*.test.tsx',
      // Cote backend, la convention est `<sujet>.spec.ts`. Ces fichiers portent
      // leur environnement en tete (`@vitest-environment node`) : jsdom n'expose
      // pas les modules node dont depend le hachage.
      'backend/**/__tests__/**/*.spec.ts',
      // `shared/` est du code sans environnement : ses tests tournent sous le
      // meme jsdom que ceux de l'application, et la convention de nom suit celle
      // de l'application (`.test.ts`), puisque c'est elle qui l'embarque.
      'shared/**/__tests__/**/*.test.ts',
    ],
  },
})
