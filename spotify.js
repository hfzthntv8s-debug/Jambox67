
/*
  Spotify Album Cover System
*/

const SpotifyCovers = {

  async search(songName) {

    const response = await fetch(
      "/api/spotify-search?q=" +
      encodeURIComponent(songName)
    );

    if (!response.ok) {
      throw new Error("Spotify-Suche fehlgeschlagen");
    }

    const data = await response.json();

    return data;
  },

  async show(songName, imageId) {

    const result = await this.search(songName);

    const image = document.getElementById(imageId);

    if (result && result.coverUrl && image) {
      image.src = result.coverUrl;
    }

    return result;
  }

};

window.SpotifyCovers = SpotifyCovers;
