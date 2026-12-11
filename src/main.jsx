import { render } from 'preact';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.cburnett.css';
import './style.css';
import { App } from './App.jsx';

render(<App />, document.getElementById('app'));
