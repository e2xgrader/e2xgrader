// The app's start page. Empty until the first features arrive (M4 onwards).
export function StartPage() {
  return (
    <div>
      <header className="bg-white border-b border-gray-200 px-10 py-8">
        <h1 className="text-3xl font-bold text-gray-900 m-0">Overview</h1>
        <p className="mt-1 text-gray-500">Assignments, grading and authoring</p>
      </header>

      <div className="px-10 py-8 max-w-5xl">
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <p className="text-sm text-gray-500">
            Assignments, grading and authoring will appear here.
          </p>
        </div>
      </div>
    </div>
  );
}
