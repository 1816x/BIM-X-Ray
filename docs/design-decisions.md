# Decisions and implementation plan

Verify each stage in order: local loading and navigation, spatial inspection, clipping and dimensioning, controlled comparisons, then reports and end-to-end validation.

Evaluated @thatopen/components 3.6.1 and @thatopen/fragments 3.6.2 (MIT) against their published peer requirements and IfcImporter documentation. Compatible, but conversion into a second FlatBuffers model adds an intermediate representation while we need direct access to STEP relationships, local transforms and meshes for auditing. Use web-ifc directly in a dedicated worker and Three.js for the viewport. Revisit Fragments for streamed large datasets.

Registry metadata and package declarations checked at setup. Runtime: React and React DOM (MIT), Three.js (MIT), lucide-react (ISC with Feather MIT notices), web-ifc (MPL-2.0, unmodified source at https://github.com/ThatOpen/engine_web-ifc). Dev: Vite, ESLint, typescript-eslint, Prettier and @types packages (MIT), Playwright and TypeScript (Apache-2.0). TypeScript 6.0.3 stays within the linter's supported range (<6.1). See package-lock.json for resolved versions and license metadata.
