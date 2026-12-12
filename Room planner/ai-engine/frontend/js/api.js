// Flask serves the page and the API on the same origin.
window.RoomApi = {
  async optimize(payload) {
    let response;
    try {
      response = await fetch('/api/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch {
      throw new Error('Could not reach Roomwise. Check that Flask is running and try again.');
    }
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('Unexpected response. Open the planner through the Flask server.');
    }
    const result = await response.json();
    if (!response.ok && !result.message) throw new Error('The planner could not process this room.');
    return result;
  }
};
