import React from "react";
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import "./style/App.css";
import SearchResult from "./components/SearchResult";
import Main from "./components/Main";
import Home from "./components/Home";
import NaverShopping from "./components/NaverShopping";
import SearchAppBar from "./components/SearchAppbar";
function App() {
  return (
    // <div className="App">
    //   <WebcamImage />
    // </div>
    <BrowserRouter>
      <div className="App">
        <SearchAppBar/>
        <div>
          <Routes>
            <Route path='/' element={<Home />}/>
            <Route path='/Main' element={<Main />}/>
            <Route path='/naverShopping/:key' element={<NaverShopping />}/>
            {/* <Route path='/main' element={<Main />}/>
            <Route path='/about' element={<About />}/>
            <Route path='/guide' element={<Guide />}/> */}
            <Route path='/searchResult' element={<SearchResult />}/>
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;